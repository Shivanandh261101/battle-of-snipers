const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
require("dotenv").config();

const Registration = require("./registration");
const TournamentSettings = require("./tournamentSettings");
const MatchResults = require("./matchResults");
const ScheduledMatch = require("./scheduledMatch");
const Season = require("./season");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Image upload configuration
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (allowedTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    return cb(
      new Error("Only JPG, PNG, and WEBP images are allowed.")
    );
  }
});

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected successfully"))
  .catch((error) =>
    console.error("MongoDB connection error:", error.message)
  );
  
  // Public API health check
  app.get("/", (req, res) => {
    res.send("Battle of Snipers API is running");
  });
  
  app.get("/api/tournament-mode", async (req, res) => {
    try {
      let settings = await TournamentSettings.findOne();
      
      if (!settings) {
        settings = await TournamentSettings.create({
          registrationOpen: false,
          tournamentStarted: false
        });
      }
      
      res.set("Cache-Control", "no-store");
      
      return res.json({
        registrationOpen: settings.registrationOpen,
        tournamentStarted: settings.tournamentStarted,
        groupAMatches: settings.groupAMatches ?? null,
        groupBMatches: settings.groupBMatches ?? null,
        qualifiersPerGroup: settings.qualifiersPerGroup ?? null
      });
    } catch (error) {
      console.error("Tournament mode error:", error.message);
      return res.status(500).json({
        message: "Could not load tournament mode."
      });
    }
  });
  
  /* PUBLIC: Verify FF UID before allowing standings access */
  app.post("/api/verify-ff-uid", async (req, res) => {
    try {
      const { ffUid } = req.body || {};
      if (typeof ffUid !== "string" || !/^[0-9]+$/.test(ffUid.trim())) {
        return res.status(400).json({
          verified: false,
          message: "Please enter a valid numeric FF UID."
        });
      }
      
      // UID verification is allowed once registration is closed.
const settings = await TournamentSettings.findOne();

if (!settings || settings.registrationOpen) {
  return res.status(403).json({
    verified: false,
    message: "UID verification"
  });
}
        
      // Search the existing registration collection.
      const player = await Registration.findOne({
        ffUid: ffUid.trim()
      })
      .select("ffUid ffName teamName group")
      .lean();
      
      if (!player) {
        return res.status(404).json({
          verified: false,
          message: "This FF UID is not registered for Season 7."
        });
      }
        
      return res.json({
        verified: true,
        ffUid: player.ffUid,
        ffName: player.ffName,
        teamName: player.teamName,
        group: player.group || null
      });
    } catch (error) {
      console.error("FF UID verification error:", error.message);
      return res.status(500).json({
        verified: false,
        message: "Unable to verify UID. Please try again."
      });
    }
  });
  
app.post("/api/scheduled-matches/for-player", async (req, res) => {
  try {
    const { ffUid } = req.body || {};

    if (typeof ffUid !== "string" || !/^[0-9]+$/.test(ffUid.trim())) {
      return res.status(400).json({
        message: "Please enter a valid numeric FF UID."
      });
    }

    const settings = await TournamentSettings.findOne();

if (!settings || settings.registrationOpen) {
  return res.status(403).json({
    message: "Scheduled matches are available after registration closes."
  });
}

    const player = await Registration.findOne({
      ffUid: ffUid.trim()
    }).select("_id teamName group");

    if (!player) {
      return res.status(404).json({
        message: "This FF UID is not registered for Season 7."
      });
    }

    const playerId = player._id.toString();

    const scheduledMatches = await ScheduledMatch.find({
  $or: [
    { team1Name: player.teamName },
    { team2Name: player.teamName }
  ]
})
  .populate({
    path: "team1Id",
    select: "teamLogo"
  })
  .populate({
    path: "team2Id",
    select: "teamLogo"
  })
  .sort({ matchDate: 1 })
.lean();

const matchResult = await MatchResults.findOne({
  group: player.group
}).lean();

const history = matchResult?.history || [];

const matchesWithScores = scheduledMatches.map(match => {
  const team1Id = match.team1Id?._id?.toString() || match.team1Id?.toString();
  const team2Id = match.team2Id?._id?.toString() || match.team2Id?.toString();

  const event = [...history].reverse().find(item => {
    if (item.scheduledMatchId) {
      return item.scheduledMatchId.toString() === match._id.toString();
    }

    const eventTeam1 = item.type === "tieBreaker"
      ? item.team1Id?.toString()
      : item.winnerId?.toString();

    const eventTeam2 = item.type === "tieBreaker"
      ? item.team2Id?.toString()
      : item.loserId?.toString();

    return (
      (eventTeam1 === team1Id && eventTeam2 === team2Id) ||
      (eventTeam1 === team2Id && eventTeam2 === team1Id)
    );
  });

  if (!event) {
    return {
      ...match,
      result: null
    };
  }

  if (event.type === "tieBreaker") {
    return {
      ...match,
      result: {
        type: "tieBreaker",
        team1Score: -10,
        team2Score: -10
      }
    };
  }

  const winnerIsTeam1 = event.winnerId.toString() === team1Id;

  return {
    ...match,
    result: {
      type: "match",
      team1Score: winnerIsTeam1 ? 8 : event.loserRounds,
      team2Score: winnerIsTeam1 ? event.loserRounds : 8,
      winnerId: event.winnerId
    }
  };
});

// Playoff matches the player's team is involved in, plus an elimination
// notice so the player dashboard can replace "No upcoming matches".
let playoffMatches = [];
let elimination = null;

try {
  const bracket = await buildSeason7Playoffs();

  if (bracket.unlocked) {
    const stageEntries = getSeason7PlayoffStageEntries(bracket);

    stageEntries.forEach(({ stage, label, matches }) => {
      matches.forEach(match => {
        const isPlayerTeam =
          match.team1Id === playerId ||
          match.team2Id === playerId;

        if (!isPlayerTeam || !match.schedule) return;

        const decisiveGame = match.games?.[match.games.length - 1];
        const winnerIsTeam1 = match.winnerId?.toString() === match.team1Id?.toString();
        playoffMatches.push({
          _id: `playoff-${stage}-${match.match}`,
          isPlayoff: true,
          stage,
          stageLabel: label,
          matchLabel: getSeason7PlayoffMatchLabel(stage, match.match),
          group: null,
          team1Name: match.team1,
          team2Name: match.team2,
          team1Id: match.team1Id,
          team2Id: match.team2Id,
          team1Logo: match.team1Logo,
          team2Logo: match.team2Logo,
          matchDate: match.schedule.matchDate,
          assignedTo: match.schedule.assignedTo,
          maps: match.schedule.maps || (match.schedule.map ? [match.schedule.map] : []),
          result: match.winnerId ? {
            type: "playoff",
            team1Score: winnerIsTeam1 ? (decisiveGame?.winnerRounds ?? 8) : (decisiveGame?.loserRounds ?? 0),      
            team2Score: winnerIsTeam1 ? (decisiveGame?.loserRounds ?? 0) : (decisiveGame?.winnerRounds ?? 8),
            winnerId: match.winnerId
          }
          : null
        });
      });
    });

    elimination = getSeason7PlayerElimination(bracket, playerId);
  }
} catch (error) {
  // A playoff lookup failure should never hide the player's league matches.
  console.error("Loading playoff info for player failed:", error.message);
}

return res.json({
  scheduledMatches: matchesWithScores,
  playoffMatches,
  elimination
});
  } catch (error) {
    console.error("Loading scheduled matches failed:", error.message);

    return res.status(500).json({
      message: "Could not load scheduled matches."
    });
  }
});

  // PUBLIC: Register a team
  app.post("/api/register", upload.single("teamLogo"), async (req, res) => {
    try {
      const { ffUid, ffName, teamName, contactNumber } = req.body;
      if (!ffUid || !ffName || !teamName || !contactNumber || !req.file) {
        return res.status(400).json({
          message: "Please complete all fields and upload your team logo."
        });
      }
      const settings = await TournamentSettings.findOne();
      
      if (!settings || !settings.registrationOpen || settings.tournamentStarted) {
        return res.status(403).json({
          message: "Tournament registration is currently closed."
        });
      }
  
      if (!/^[0-9]+$/.test(ffUid || "")) {
        return res.status(400).json({
          message: "FF UID must contain numbers only."
        });
      }
      
      if (!/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test((teamName || "").trim())) {
        return res.status(400).json({
          message: "Team Name can contain letters, numbers, and single spaces only."
        });
      }
      
      if (!String(ffName || "").trim()) {
        return res.status(400).json({
          message: "FF Name / IGN cannot be empty."
        });
      }
      
      if (!/^[0-9]{10}$/.test((contactNumber || "").trim())) {
        return res.status(400).json({
          message: "Contact / WhatsApp Number must be exactly 10 digits."
        });
      }
      
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: "battle-of-snipers-season-7/team-logos",
            resource_type: "image"
          },
          (error, uploadedImage) => {
            if (error) return reject(error);
            resolve(uploadedImage);
          }
        );
        stream.end(req.file.buffer);
      });
      
      const registration = new Registration({
        ffUid: ffUid.trim(),
        ffName: ffName.trim(),
        teamName: teamName.trim(),
        contactNumber: contactNumber.trim(),
        teamLogo: result.secure_url,
        teamLogoPublicId: result.public_id
      });
      await registration.save();
      
      return res.status(201).json({
        message: "Registration successful",
        registrationId: registration._id
      });
    } catch (error) {
      console.error("Registration error:", error.message);
      return res.status(500).json({
        message: "Registration failed. Please try again."
      });
    }
  });
  
  // Compare secret strings without an early character-by-character exit
  function safeCompare(value, expected) {
    if (typeof value !== "string" || typeof expected !== "string") {
      return false;
    }
    
    const valueBuffer = Buffer.from(value);
    const expectedBuffer = Buffer.from(expected);
    
    return (
      valueBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(valueBuffer, expectedBuffer)
    );
  }
  
  // ADMIN: Login
  app.post("/api/admin/login", (req, res) => {
    const { username, password } = req.body || {};
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !process.env.JWT_SECRET) {
      console.error("Admin credentials or JWT secret are missing.");
      return res.status(500).json({
        message: "Admin login is not configured on the server."
      });
    }
    
    const validUsername = safeCompare(
      username,
      process.env.ADMIN_USERNAME
    );
    
    const validPassword = safeCompare(
      password,
      process.env.ADMIN_PASSWORD
    );
    
    if (!validUsername || !validPassword) {
      return res.status(401).json({
        message: "Invalid username or password."
      });
    }
    
    const token = jwt.sign(
      {
        role: "admin",
        username: process.env.ADMIN_USERNAME
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );
    
    return res.json({
      message: "Admin login successful.",
      token
    });
  });
  
  // Middleware: Protect admin routes
  function verifyAdmin(req, res, next) {
    if (!process.env.JWT_SECRET || !process.env.ADMIN_USERNAME) {
      return res.status(500).json({
        message: "Admin authentication is not configured."
      });
    }
    
    const authorization = req.headers.authorization || "";
    const parts = authorization.split(" ");
    
    if (parts.length !== 2 || parts[0] !== "Bearer") {
      return res.status(401).json({
        message: "Admin authentication required."
      });
    }
    
    try {
      const decoded = jwt.verify(
        parts[1],
        process.env.JWT_SECRET
      );
      
      if (decoded.role !== "admin" || decoded.username !== process.env.ADMIN_USERNAME) {
        return res.status(403).json({
          message: "Access denied."
        });
      }
      
      return next();
    } catch (error) {
      return res.status(401).json({
        message: "Your session expired. Please log in again."
      });
    }
  }
  
  // Validate team match limits and opponent repeat limits
async function validateScheduledMatchLimit({
  group,
  team1Id,
  team2Id,
  team1Name,
  team2Name,
  excludeMatchId = null
}) {
  const settings = await TournamentSettings.findOne();

  if (!settings) {
    return "Tournament match settings not found.";
  }

  const maxMatches =
    group === "A"
      ? settings.groupAMatches
      : settings.groupBMatches;

  const teamCount = await Registration.countDocuments({ group });

  const oneRound = teamCount - 1;
  const twoRounds = 2 * oneRound;

  if (maxMatches !== oneRound && maxMatches !== twoRounds) {
    return `Please configure valid matches per team for Group ${group}.`;
  }

  // 12 matches = 1 meeting per opponent
  // 24 matches = 2 meetings per opponent
  const maxPairMatches = maxMatches === oneRound ? 1 : 2;

  const excludeFilter = excludeMatchId
    ? { _id: { $ne: excludeMatchId } }
    : {};

  // Count matches already scheduled for both teams
  const team1Matches = await ScheduledMatch.countDocuments({
    group,
    ...excludeFilter,
    $or: [
      { team1Id },
      { team2Id: team1Id }
    ]
  });

  const team2Matches = await ScheduledMatch.countDocuments({
    group,
    ...excludeFilter,
    $or: [
      { team1Id: team2Id },
      { team2Id }
    ]
  });

  // Count how many times these exact teams have played
  const pairMatches = await ScheduledMatch.countDocuments({
    group,
    ...excludeFilter,
    $or: [
      { team1Id, team2Id },
      { team1Id: team2Id, team2Id: team1Id }
    ]
  });

  if (pairMatches >= maxPairMatches) {
    return `${team1Name} vs ${team2Name} has already reached the allowed limit of ${maxPairMatches} match(es).`;
  }

  if (team1Matches >= maxMatches) {
    return `${team1Name} has already reached its maximum of ${maxMatches} matches.`;
  }

  if (team2Matches >= maxMatches) {
    return `${team2Name} has already reached its maximum of ${maxMatches} matches.`;
  }

  return null;
}

  app.put("/api/admin/tournament-mode", verifyAdmin, async (req, res) => {
    try {
      const {
        registrationOpen,
        tournamentStarted,
        groupAMatches,
        groupBMatches,
        qualifiersPerGroup
      } = req.body || {};

      if (typeof registrationOpen !== "boolean" || typeof tournamentStarted !== "boolean") {
        return res.status(400).json({
          message: "Both settings must be true or false."
        });
      }

      if (registrationOpen && tournamentStarted) {
        return res.status(400).json({
          message: "Close registration before starting the tournament."
        });
      }

      const validMatchSetting = (value) => value === null || value === undefined || (Number.isInteger(value) && value >= 1);
      
      if (!validMatchSetting(groupAMatches) || !validMatchSetting(groupBMatches)) {
        return res.status(400).json({
          message: "Match settings must be positive whole numbers or null."
        });
      }

      const validateGroupMatches = async (group, matches) => {
        if (matches === null || matches === undefined) {
          return null;
        }

        const teamCount = await Registration.countDocuments({ group });

        if (teamCount < 2) {
          return `Assign at least 2 teams to Group ${group} first.`;
        }

        const oneRound = teamCount - 1;
        const twoRounds = 2 * oneRound;

        if (matches !== oneRound && matches !== twoRounds) {
          return `Group ${group} allows only ${oneRound} or ${twoRounds} matches per team.`;
        }

        return null;
      };

      const groupAError = await validateGroupMatches("A", groupAMatches);

      if (groupAError) {
        return res.status(400).json({ message: groupAError });
      }

      const groupBError = await validateGroupMatches("B", groupBMatches);

      if (groupBError) {
        return res.status(400).json({ message: groupBError });
      }
      
      if (groupAMatches !== undefined && groupAMatches !== null && groupBMatches !== undefined && groupBMatches !== null && groupAMatches !== groupBMatches) {
        return res.status(400).json({
          message: "Both groups must use the same matches-per-team setting."
        });
      }

      // Validate qualifiers only when a non-null value is supplied.
      if (qualifiersPerGroup !== undefined && qualifiersPerGroup !== null) {
        if (!Number.isInteger(qualifiersPerGroup) || qualifiersPerGroup < 1) {
          return res.status(400).json({
            message: "Qualifiers must be a positive whole number."
          });
        }

        const groupACount = await Registration.countDocuments({
          group: "A"
        });

        const groupBCount = await Registration.countDocuments({
          group: "B"
        });

        if (groupACount !== groupBCount || groupACount < 1) {
          return res.status(400).json({
            message: "Assign an equal number of teams to Group A and Group B first."
          });
        }

        if (qualifiersPerGroup > groupACount) {
          return res.status(400).json({
            message: `Qualifiers cannot exceed ${groupACount} teams per group.`
          });
        }
      }

      let settings = await TournamentSettings.findOne();

      if (!settings) {
        settings = new TournamentSettings();
      }

      settings.registrationOpen = registrationOpen;
      settings.tournamentStarted = tournamentStarted;

      if (groupAMatches !== undefined) {
        settings.groupAMatches = groupAMatches;
      }

      if (groupBMatches !== undefined) {
        settings.groupBMatches = groupBMatches;
      }

      if (qualifiersPerGroup !== undefined) {
        settings.qualifiersPerGroup = qualifiersPerGroup;
      }

      await settings.save();

      return res.json({
        message: "Tournament mode updated successfully.",
        registrationOpen: settings.registrationOpen,
        tournamentStarted: settings.tournamentStarted,
        groupAMatches: settings.groupAMatches ?? null,
        groupBMatches: settings.groupBMatches ?? null,
        qualifiersPerGroup: settings.qualifiersPerGroup ?? null
      });
    } catch (error) {
      console.error("Updating tournament mode failed:", error.message);

      return res.status(500).json({
        message: "Could not update tournament mode."
      });
    }
  }
);

// ADMIN: Get all registrations
app.get("/api/admin/registrations", verifyAdmin, async (req, res) => {
  try {
    const registrations = await Registration.find({})
    .select("ffUid ffName teamName contactNumber teamLogo group registeredAt")
    .sort({ registeredAt: -1 })
    .lean();
    return res.json({ registrations });
  } catch (error) {
    console.error("Loading registrations failed:", error.message);
    return res.status(500).json({
      message: "Could not load registrations."
    });
  }
});

 // ADMIN: Schedule a match
app.post("/api/admin/scheduled-matches", verifyAdmin, async (req, res) => {
  try {
    const {
      group,
      team1Id,
      team2Id,
      matchDate,
      assignedTo
    } = req.body || {};

    // Scheduling is allowed only before the tournament starts.
    const settings = await TournamentSettings.findOne();

    if (
      !settings ||
      settings.registrationOpen ||
      settings.tournamentStarted
    ) {
      return res.status(403).json({
        message:
          "Scheduling is allowed only when registration is closed and the tournament has not started."
      });
    }

    if (!["A", "B"].includes(group)) {
      return res.status(400).json({
        message: "Select a valid group."
      });
    }

    if (
      !mongoose.isValidObjectId(team1Id) ||
      !mongoose.isValidObjectId(team2Id)
    ) {
      return res.status(400).json({
        message: "Select two valid teams."
      });
    }

    if (team1Id === team2Id) {
      return res.status(400).json({
        message: "A team cannot play against itself."
      });
    }

    if (!assignedTo || !assignedTo.trim()) {
      return res.status(400).json({
        message: "Assigned To is required."
      });
    }

    const scheduledDate = new Date(matchDate);

    if (
      !matchDate ||
      Number.isNaN(scheduledDate.getTime()) ||
      scheduledDate <= new Date()
    ) {
      return res.status(400).json({
        message: "Select a valid future match date and time."
      });
    }

    // Both teams must belong to the selected group.
    const teams = await Registration.find({
      _id: { $in: [team1Id, team2Id] },
      group
    }).select("_id teamName group");

    if (teams.length !== 2) {
      return res.status(400).json({
        message:
          "Both teams must be assigned to the selected group."
      });
    }

    const team1 = teams.find(
      team => team._id.toString() === team1Id
    );

    const team2 = teams.find(
      team => team._id.toString() === team2Id
    );

    const matchLimitError = await validateScheduledMatchLimit({
  group,
  team1Id,
  team2Id,
  team1Name: team1.teamName,
  team2Name: team2.teamName
});

if (matchLimitError) {
  return res.status(400).json({
    message: matchLimitError
  });
}

    const scheduledMatch = await ScheduledMatch.create({
      group,
      team1Id: team1._id,
      team1Name: team1.teamName,
      team2Id: team2._id,
      team2Name: team2.teamName,
      matchDate: scheduledDate,
      assignedTo: assignedTo.trim()
    });

    return res.status(201).json({
      message: "Match scheduled successfully.",
      scheduledMatch
    });
  } catch (error) {
    console.error("Scheduling match failed:", error.message);

    return res.status(500).json({
      message: "Could not schedule the match."
    });
  }
});

 // ADMIN: Get all scheduled matches
app.get("/api/admin/scheduled-matches", verifyAdmin, async (req, res) => {
  try {
    const scheduledMatches = await ScheduledMatch.find({})
      .sort({ matchDate: 1 })
      .lean();

    return res.set("Cache-Control", "no-store").json({
      scheduledMatches
    });
  } catch (error) {
    console.error("Loading admin scheduled matches failed:", error.message);

    return res.status(500).json({
      message: "Could not load scheduled matches."
    });
  }
});

// ADMIN: Delete any scheduled match, upcoming or completed
app.delete("/api/admin/scheduled-matches/:id", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid match ID."
      });
    }

    const deletedMatch = await ScheduledMatch.findByIdAndDelete(id);

    if (!deletedMatch) {
      return res.status(404).json({
        message: "Scheduled match not found."
      });
    }

    return res.status(200).json({
      message: "Scheduled match deleted successfully."
    });
  } catch (error) {
    console.error("Deleting scheduled match failed:", error.message);

    return res.status(500).json({
      message: "Could not delete the scheduled match."
    });
  }
});

// ADMIN: Change the teams of a scheduled match.
// Unlike the regular edit, this is allowed for completed matches too,
// because the fixture date and time must stay as they were played.
app.put("/api/admin/scheduled-matches/:id/teams", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { group, team1Id, team2Id } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid match ID." });
    }

    const scheduledMatch = await ScheduledMatch.findById(id);

    if (!scheduledMatch) {
      return res.status(404).json({ message: "Scheduled match not found." });
    }

    const nextGroup = group || scheduledMatch.group;

    if (!["A", "B"].includes(nextGroup)) {
      return res.status(400).json({ message: "Select a valid group." });
    }

    if (
      !mongoose.isValidObjectId(team1Id) ||
      !mongoose.isValidObjectId(team2Id)
    ) {
      return res.status(400).json({ message: "Select two valid teams." });
    }

    if (team1Id === team2Id) {
      return res.status(400).json({
        message: "A team cannot play against itself."
      });
    }

    const teams = await Registration.find({
      _id: { $in: [team1Id, team2Id] },
      group: nextGroup
    }).select("_id teamName group");

    if (teams.length !== 2) {
      return res.status(400).json({
        message: "Both teams must belong to the selected group."
      });
    }

    const team1 = teams.find(team => team._id.toString() === team1Id);
    const team2 = teams.find(team => team._id.toString() === team2Id);

    const matchLimitError = await validateScheduledMatchLimit({
      group: nextGroup,
      team1Id,
      team2Id,
      team1Name: team1.teamName,
      team2Name: team2.teamName,
      excludeMatchId: scheduledMatch._id
    });

    if (matchLimitError) {
      return res.status(400).json({ message: matchLimitError });
    }

    scheduledMatch.group = nextGroup;
    scheduledMatch.team1Id = team1._id;
    scheduledMatch.team1Name = team1.teamName;
    scheduledMatch.team2Id = team2._id;
    scheduledMatch.team2Name = team2.teamName;

    await scheduledMatch.save();

    return res.json({
      message: "Match teams updated successfully.",
      scheduledMatch
    });
  } catch (error) {
    console.error("Updating match teams failed:", error.message);

    return res.status(500).json({
      message: "Could not update the match teams."
    });
  }
});

// ADMIN: Update an upcoming scheduled match
app.put("/api/admin/scheduled-matches/:id", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { group, team1Id, team2Id, matchDate, assignedTo } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid match ID." });
    }

    const scheduledMatch = await ScheduledMatch.findById(id);

    if (!scheduledMatch) {
      return res.status(404).json({ message: "Scheduled match not found." });
    }

    // Never allow editing a match whose scheduled date and time has passed.
    if (new Date(scheduledMatch.matchDate).getTime() <= Date.now()) {
      return res.status(403).json({
        message: "Completed matches cannot be edited."
      });
    }

    if (!["A", "B"].includes(group)) {
      return res.status(400).json({ message: "Select a valid group." });
    }

    if (
      !mongoose.isValidObjectId(team1Id) ||
      !mongoose.isValidObjectId(team2Id)
    ) {
      return res.status(400).json({ message: "Select two valid teams." });
    }

    if (team1Id === team2Id) {
      return res.status(400).json({
        message: "A team cannot play against itself."
      });
    }

    if (!assignedTo || !assignedTo.trim()) {
      return res.status(400).json({
        message: "Assigned To is required."
      });
    }

    const scheduledDate = new Date(matchDate);

    if (
      !matchDate ||
      Number.isNaN(scheduledDate.getTime()) ||
      scheduledDate.getTime() <= Date.now()
    ) {
      return res.status(400).json({
        message: "Select a valid future match date and time."
      });
    }

    const teams = await Registration.find({
      _id: { $in: [team1Id, team2Id] },
      group
    }).select("_id teamName group");

    if (teams.length !== 2) {
      return res.status(400).json({
        message: "Both teams must belong to the selected group."
      });
    }

    const team1 = teams.find(
      team => team._id.toString() === team1Id
    );

    const team2 = teams.find(
      team => team._id.toString() === team2Id
    );

    const matchLimitError = await validateScheduledMatchLimit({
  group,
  team1Id,
  team2Id,
  team1Name: team1.teamName,
  team2Name: team2.teamName,
  excludeMatchId: scheduledMatch._id
});

if (matchLimitError) {
  return res.status(400).json({
    message: matchLimitError
  });
}

    scheduledMatch.group = group;
    scheduledMatch.team1Id = team1._id;
    scheduledMatch.team1Name = team1.teamName;
    scheduledMatch.team2Id = team2._id;
    scheduledMatch.team2Name = team2.teamName;
    scheduledMatch.matchDate = scheduledDate;
    scheduledMatch.assignedTo = assignedTo.trim();

    await scheduledMatch.save();

    return res.json({
      message: "Scheduled match updated successfully.",
      scheduledMatch
    });
  } catch (error) {
    console.error("Updating scheduled match failed:", error.message);

    return res.status(500).json({
      message: "Could not update the scheduled match."
    });
  }
});

// ADMIN: Assign a registered team to Group A, Group B, or Unassigned
app.put("/api/admin/registrations/:id/group", verifyAdmin, async (req, res) => {
  try {
    const settings = await TournamentSettings.findOne();
    if (!settings || settings.registrationOpen || settings.tournamentStarted) {
      return res.status(403).json({
        message: "Group assignment is allowed only when registration is closed and the tournament has not started."
      });
    }
    
    const { id } = req.params;
    const { group } = req.body || {};
      
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid registration ID."
      });
    }

    if (![ "A", "B", null ].includes(group)) {
      return res.status(400).json({
        message: "Group must be A, B, or null."
      });
    }
    
    const registration = await Registration.findByIdAndUpdate(id, { $set: { group } },
      { 
        new: true, runValidators: true 
      }
    ).select("_id ffUid ffName teamName group teamLogo registeredAt");
    
    if (!registration) {
      return res.status(404).json({
        message: "Registration not found."
     });
    }

    return res.json({
      message: "Team group saved successfully.", registration
    });
  } catch (error) {
    console.error("Saving team group failed:", error.message);
    return res.status(500).json({
      message: "Could not save the team group."
    });
  }
});

// ADMIN: Edit the four editable registration detail fields
app.put("/api/admin/registrations/:id", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { ffUid, ffName, teamName, contactNumber } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid registration ID." });
    }

    const details = {
      ffUid: String(ffUid || "").trim(),
      ffName: String(ffName || "").trim(),
      teamName: String(teamName || "").trim(),
      contactNumber: String(contactNumber || "").trim()
    };

    if (!details.ffUid || !details.ffName || !details.teamName || !details.contactNumber) {
      return res.status(400).json({
        message: "FF UID, FF Name, Team Name and Contact Number are all required."
      });
    }

    if (!/^[0-9]+$/.test(details.ffUid)) {
      return res.status(400).json({ message: "FF UID must contain numbers only." });
    }

    if (!/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(details.teamName)) {
      return res.status(400).json({
        message: "Team Name can contain letters, numbers, and single spaces only."
      });
    }

    if (!/^[0-9]{10}$/.test(details.contactNumber)) {
      return res.status(400).json({
        message: "Contact / WhatsApp Number must be exactly 10 digits."
      });
    }

    const registration = await Registration.findByIdAndUpdate(
      id,
      { $set: details },
      { new: true, runValidators: true }
    ).select("_id ffUid ffName teamName contactNumber group teamLogo registeredAt");

    if (!registration) {
      return res.status(404).json({ message: "Registration not found." });
    }

    return res.json({
      message: "Registration details updated successfully.",
      registration
    });
  } catch (error) {
    console.error("Updating registration failed:", error.message);
    return res.status(500).json({
      message: "Could not update the registration."
    });
  }
});

// PUBLIC: Read-only group lists for the standings page
app.get("/api/standings/teams", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const registrations = await Registration.find({
      group: { $in: ["A", "B"] }
    })
    .select("_id teamName teamLogo group registeredAt")
    .sort({ teamName: 1 })
    .lean();
    
    return res.json({
      groups: {
        A: registrations.filter(team => team.group === "A"),
        B: registrations.filter(team => team.group === "B")
      }
    });
  } catch (error) {
    console.error("Loading public standings teams failed:", error.message);
    
    return res.status(500).json({
      message: "Could not load standings teams."
    });
  }
});

// PUBLIC: Get all historical seasons
app.get("/api/seasons", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const seasons = await Season.find({
      status: "Completed"
    })
    .select("seasonNumber title status")
    .sort({ seasonNumber: -1 })
    .lean();

    return res.json({ seasons });
  } catch (error) {
    console.error("Loading seasons failed:", error.message);
    return res.status(500).json({
      message: "Could not load seasons."
    });
  }
});

// PUBLIC: Get one season and its standings/matches
app.get("/api/seasons/:seasonNumber", async (req, res) => {
  try {
    const seasonNumber = Number(req.params.seasonNumber);

    if (!Number.isInteger(seasonNumber) || seasonNumber < 1) {
      return res.status(400).json({
        message: "Invalid season number."
      });
    }

    const season = await Season.findOne({ seasonNumber }).lean();

    if (!season) {
      return res.status(404).json({
        message: "Season not found."
      });
    }

    res.set("Cache-Control", "no-store");
    return res.json({ season });
  } catch (error) {
    console.error("Loading season failed:", error.message);
    return res.status(500).json({
      message: "Could not load season."
    });
  }
});

const ROUND_POINTS = {
  0: 10,
  1: 9,
  2: 8,
  3: 7,
  4: 6,
  5: 5,
  6: 4,
  7: 3
};

// Conservative qualification check using possible remaining points.
function getQualificationStatus(team, teams, qualifiersPerGroup, maxMatches) {
  if (
    !Number.isInteger(qualifiersPerGroup) ||
    qualifiersPerGroup < 1 ||
    !Number.isInteger(maxMatches) ||
    maxMatches < 1
  ) {
    return null;
  }

  const remaining = Math.max(0, maxMatches - team.played);

  // Candidate's worst and best possible final scores.
  const candidateMin = {
    total: team.totalPoints,
    rounds: team.roundsPoints - (remaining * 10)
  };

  const candidateMax = {
    total: team.totalPoints + (remaining * 4),
    rounds: team.roundsPoints + (remaining * 10)
  };

  let possibleRivals = 0;
  let guaranteedRivalsAhead = 0;

  for (const rival of teams) {
    if (rival._id.toString() === team._id.toString()) continue;

    const rivalRemaining = Math.max(0, maxMatches - rival.played);

    const rivalMax = {
      total: rival.totalPoints + (rivalRemaining * 4),
      rounds: rival.roundsPoints + (rivalRemaining * 10)
    };

    const rivalMin = {
      total: rival.totalPoints,
      rounds: rival.roundsPoints - (rivalRemaining * 10)
    };

    // Could this rival finish ahead of or level with this team?
    if (
      rivalMax.total > candidateMin.total ||
      (
        rivalMax.total === candidateMin.total &&
        rivalMax.rounds >= candidateMin.rounds
      )
    ) {
      possibleRivals++;
    }

    // Is this rival guaranteed to finish strictly ahead?
    if (
      rivalMin.total > candidateMax.total ||
      (
        rivalMin.total === candidateMax.total &&
        rivalMin.rounds > candidateMax.rounds
      )
    ) {
      guaranteedRivalsAhead++;
    }
  }

  if (possibleRivals < qualifiersPerGroup) {
    return "Q";
  }

  if (guaranteedRivalsAhead >= qualifiersPerGroup) {
    return "E";
  }

  return null;
}

// Standings order: total points, round points, then the rank each team held
// before its own latest match. That last step keeps a team ahead when two
// teams finish level on points and rounds.
function compareStandings(a, b, previousRanks = new Map()) {
  const totalDiff = b.totalPoints - a.totalPoints;
  if (totalDiff) return totalDiff;

  const roundsDiff = b.roundsPoints - a.roundsPoints;
  if (roundsDiff) return roundsDiff;

  const aRank = previousRanks.get(a._id?.toString()) ?? Number.POSITIVE_INFINITY;
  const bRank = previousRanks.get(b._id?.toString()) ?? Number.POSITIVE_INFINITY;

  if (aRank !== bRank) return aRank - bRank;

  return a.teamName.localeCompare(b.teamName);
}

function getStandingsRanks(teams, previousRanks) {
  return new Map(
    [...teams]
      .sort((a, b) => compareStandings(a, b, previousRanks))
      .map((team, index) => [team._id.toString(), index + 1])
  );
}

// Replays history to find the rank each team held before its own latest event.
// Those ranks are also the tie-break key for teams level on points and rounds.
function buildStandingsContext(currentTeams, history) {
  const movement = {};

  // Rebuild standings from the complete match history.
  const replayTeams = currentTeams.map(team => ({
    _id: team._id,
    teamName: team.teamName,
    won: 0,
    lost: 0,
    roundsPoints: 0,
    totalPoints: 0,
    played: 0
  }));

  const previousRanks = new Map();

  const getRanks = () => getStandingsRanks(replayTeams, previousRanks);

  for (const event of history || []) {
    const ranksBeforeEvent = getRanks();
    let involvedIds = [];

    if (event.type === "tieBreaker") {
      const team1 = replayTeams.find(
        team => team._id.toString() === event.team1Id?.toString()
      );

      const team2 = replayTeams.find(
        team => team._id.toString() === event.team2Id?.toString()
      );

      if (!team1 || !team2) continue;

      team1.lost += 1;
      team1.roundsPoints += event.team1RoundPoints || 0;
      team1.played = team1.won + team1.lost;

      team2.lost += 1;
      team2.roundsPoints += event.team2RoundPoints || 0;
      team2.played = team2.won + team2.lost;

      involvedIds = [
        team1._id.toString(),
        team2._id.toString()
      ];
    } else {
      const winner = replayTeams.find(
        team => team._id.toString() === event.winnerId?.toString()
      );

      const loser = replayTeams.find(
        team => team._id.toString() === event.loserId?.toString()
      );

      if (!winner || !loser) continue;

      winner.won += 1;
      winner.roundsPoints += event.winnerRoundPoints || 0;
      winner.totalPoints = winner.won * 4;
      winner.played = winner.won + winner.lost;

      loser.lost += 1;
      loser.roundsPoints += event.loserRoundPoints || 0;
      loser.totalPoints = loser.won * 4;
      loser.played = loser.won + loser.lost;

      involvedIds = [
        winner._id.toString(),
        loser._id.toString()
      ];
    }

    // Keep the rank from BEFORE this team's latest match.
    for (const id of involvedIds) {
      previousRanks.set(id, ranksBeforeEvent.get(id));
    }
  }

  const currentRanks = getStandingsRanks(currentTeams, previousRanks);

  // Compare each team with its rank before its own latest match.
  for (const team of currentTeams) {
    const id = team._id.toString();
    const referenceRank = previousRanks.get(id);
    const currentRank = currentRanks.get(id);

    movement[id] = referenceRank ? referenceRank - currentRank : 0;
  }

  return { movement, previousRanks };
}

function getRankMovement(currentTeams, history) {
  return buildStandingsContext(currentTeams, history).movement;
}

// ADMIN: Save a match result
app.post("/api/admin/standings/match", verifyAdmin, async (req, res) => {
  try {
    const { group, winnerId, loserId, loserRounds } = req.body || {};
    if (!["A", "B"].includes(group)) {
      return res.status(400).json({
        message: "Group must be A or B."
      });
    }

    if (!mongoose.isValidObjectId(winnerId) || !mongoose.isValidObjectId(loserId)) {
      return res.status(400).json({
        message: "Select valid winner and loser teams."
      });
    }
    
    if (winnerId === loserId) {
      return res.status(400).json({
        message: "Winner and loser cannot be the same team."
      });
    }

    if (!Number.isInteger(loserRounds) || loserRounds < 0 || loserRounds > 7) {
      return res.status(400).json({
        message: "Loser's rounds must be between 0 and 7."
      });
    }

    const assignedTeams = await Registration.find({group})
    .select("_id teamName")
    .lean();

    const winnerRegistration = assignedTeams.find(team => team._id.toString() === winnerId);
    
    const loserRegistration = assignedTeams.find(team => team._id.toString() === loserId);

    if (!winnerRegistration || !loserRegistration) {
      return res.status(400).json({
        message: "Both teams must be assigned to the selected group."
      });
    }

    let result = await MatchResults.findOne({ group });

    if (!result) {
      result = new MatchResults({
        group,
        teams: assignedTeams.map(team => ({
          registrationId: team._id,
          teamName: team.teamName,
          won: 0,
          lost: 0,
          roundsPoints: 0,
          totalPoints: 0
        })),
        history: []
      });
    }

    // Add newly assigned teams without resetting existing scores.
    for (const team of assignedTeams) {
      const exists = result.teams.some(saved => saved.registrationId.toString() === team._id.toString());

      if (!exists) {
        result.teams.push({
          registrationId: team._id,
          teamName: team.teamName,
          won: 0,
          lost: 0,
          roundsPoints: 0,
          totalPoints: 0
        });
      }
    }

    const winner = result.teams.find(team => team.registrationId.toString() === winnerId);
    const loser = result.teams.find(team => team.registrationId.toString() === loserId);
    if (!winner || !loser) {
      return res.status(400).json({
        message: "Could not find both teams in the score table."
      });
    }
    
    const settings = await TournamentSettings.findOne();
    const maxMatches = settings?.groupAMatches;
    
    if (!settings || !Number.isInteger(maxMatches) || maxMatches < 1 || settings.groupBMatches !== maxMatches) {
      return res.status(400).json({
        message: "Please configure the same valid match limit for both groups first."
      });
    }
    
    if (!Number.isInteger(maxMatches) || maxMatches < 1) {
      return res.status(400).json({
        message: `Please configure the match limit for Group ${group} first.`
      });
    }
    
    if (winner.won + winner.lost >= maxMatches || loser.won + loser.lost >= maxMatches) {
      return res.status(400).json({
        message: `A team in Group ${group} has reached its ${maxMatches}-match limit.`
      });
    }
    
    if (loserRounds === null || loserRounds === undefined || loserRounds === "" || !Number.isInteger(Number(loserRounds)) || Number(loserRounds) < 0 || Number(loserRounds) > 7) {
      return res.status(400).json({
        message: "Please select valid loser rounds (0–7)."
      });
    }
    
    const scheduledMatch = await ScheduledMatch.findOne({
  group,
  $or: [
    {
      team1Id: winner.registrationId,
      team2Id: loser.registrationId
    },
    {
      team1Id: loser.registrationId,
      team2Id: winner.registrationId
    }
  ]
});

    const roundPoints = ROUND_POINTS[loserRounds];

    // Preserve the original Season 6 scoring rules.
    winner.won += 1;
    winner.roundsPoints += roundPoints;
    winner.totalPoints = winner.won * 4;

    loser.lost += 1;
    loser.roundsPoints -= roundPoints;
    loser.totalPoints = loser.won * 4;

    result.history.push({
      group,
      winnerId: winner.registrationId,
      loserId: loser.registrationId,
      loserRounds,
      winnerRoundPoints: roundPoints,
      loserRoundPoints: -roundPoints,
      winnerTotalPoints: winner.totalPoints,
      scheduledMatchId: scheduledMatch?._id || null,
      loserTotalPoints: loser.totalPoints
    });

    await result.save();

    return res.json({
      message: "Match result saved successfully.", group, teams: result.teams, history: result.history
    });
  } catch (error) {
    console.error("Saving match result failed:", error.message);
    return res.status(500).json({
      message: "Could not save match result."
    });
  }
});

app.post("/api/admin/standings/tie-breaker", verifyAdmin, async (req, res) => {
  try {
    const { group, team1Id, team2Id } = req.body || {};
    if (!["A", "B"].includes(group)) {
      return res.status(400).json({
        message: "Group must be A or B."
      });
    }

    if (!mongoose.isValidObjectId(team1Id) || !mongoose.isValidObjectId(team2Id)) {
      return res.status(400).json({
        message: "Select two valid teams."
      });
    }

    if (team1Id === team2Id) {
      return res.status(400).json({
        message: "Select two different teams."
      });
    }

    const assignedTeams = await Registration.find({ group })
    .select("_id teamName")
    .lean();
    
    const team1Registration = assignedTeams.find(team => team._id.toString() === team1Id);
    const team2Registration = assignedTeams.find(team => team._id.toString() === team2Id);
    
    if (!team1Registration || !team2Registration) {
      return res.status(400).json({
        message: "Both teams must belong to the selected group."
      });
    }

    let result = await MatchResults.findOne({ group });
    
    if (!result) {
      result = new MatchResults({group, 
        teams: assignedTeams.map(team => ({
          registrationId: team._id,
          teamName: team.teamName,
          won: 0,
          lost: 0,
          roundsPoints: 0,
          totalPoints: 0
        })),
        history: []
      });
    }

    // Add newly registered teams without resetting existing scores.
    for (const team of assignedTeams) {
      const exists = result.teams.some(saved => saved.registrationId.toString() === team._id.toString());
      if (!exists) {
        result.teams.push({
          registrationId: team._id,
          teamName: team.teamName,
          won: 0,
          lost: 0,
          roundsPoints: 0,
          totalPoints: 0
        });
      }
    }

    const team1 = result.teams.find(team => team.registrationId.toString() === team1Id);
    const team2 = result.teams.find(team => team.registrationId.toString() === team2Id);
    
    if (!team1 || !team2) {
      return res.status(400).json({
        message: "Could not find both teams in the score table."
      });
    }
    
    const settings = await TournamentSettings.findOne();
    const maxMatches = settings?.groupAMatches;
    
    if (!settings || !Number.isInteger(maxMatches) || maxMatches < 1 || settings.groupBMatches !== maxMatches) {
      return res.status(400).json({
        message:"Please configure the same valid match limit for both groups first."
      });
    }
    
    if (team1.won + team1.lost >= maxMatches || team2.won + team2.lost >= maxMatches) {
      return res.status(400).json({
        message: `A selected team has already reached its ${maxMatches}-match limit. Tie breaker cannot be saved.`
      });
    }

    const scheduledMatch = await ScheduledMatch.findOne({
  group,
  $or: [
    {
      team1Id: team1.registrationId,
      team2Id: team2.registrationId
    },
    {
      team1Id: team2.registrationId,
      team2Id: team1.registrationId
    }
  ]
});

    // Apply the tie-breaker penalty to both teams.
    team1.lost += 1;
    team1.roundsPoints -= 10;

    team2.lost += 1;
    team2.roundsPoints -= 10;

    // totalPoints intentionally remains unchanged.
    result.history.push({
      type: "tieBreaker",
      group,
      scheduledMatchId: scheduledMatch?._id || null,
      team1Id: team1.registrationId,
      team2Id: team2.registrationId,
      team1RoundPoints: -10,
      team2RoundPoints: -10
    });

    await result.save();

    return res.json({
      message: "Tie breaker saved successfully.",
      group,
      teams: result.teams,
      history: result.history
    });
  } catch (error) {
    console.error("Saving tie breaker failed:", error);
    return res.status(500).json({
      message: "Could not save tie breaker."
    });
  }
});

app.get("/api/standings/points", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const registrations = await Registration.find({group: { $in: ["A", "B"] }})
    .select("_id teamName teamLogo group")
    .sort({ teamName: 1 })
    .lean();

    const results = await MatchResults.find({group: { $in: ["A", "B"] }}).lean();
    const settings = await TournamentSettings.findOne().lean();
    const qualifiersPerGroup = settings?.qualifiersPerGroup ?? null;
    const groups = { A: [], B: [] };

    
for (const group of ["A", "B"]) {
  const savedResult = results.find(result => result.group === group);
  const savedTeams = savedResult?.teams || [];

  const groupTeams = registrations
    .filter(team => team.group === group)
    .map(team => {
      const score = savedTeams.find(
        saved => saved.registrationId.toString() === team._id.toString()
      );

      return {
        _id: team._id,
        teamName: team.teamName,
        teamLogo: team.teamLogo,
        played: (score?.won || 0) + (score?.lost || 0),
        won: score?.won || 0,
        lost: score?.lost || 0,
        roundsPoints: score?.roundsPoints || 0,
        totalPoints: score?.totalPoints || 0
      };
    });

  // Level teams keep the order they held before their latest match.
  const { movement: rankMovement, previousRanks } = buildStandingsContext(
    groupTeams,
    savedResult?.history || []
  );

  groupTeams.sort((a, b) => compareStandings(a, b, previousRanks));

  groups[group] = groupTeams.map(team => ({
    ...team,

    rankChange: rankMovement[team._id.toString()] || 0,

    qualificationStatus:
      groupTeams.some(row => row.played > 0)
        ? getQualificationStatus(
            team,
            groupTeams,
            qualifiersPerGroup,
            settings?.groupAMatches
          )
        : null
  }));
}

    return res.json({ groups });
  } catch (error) {
    console.error("Loading points table failed:", error.message);

    return res.status(500).json({
      message: "Could not load points table."
    });
  }
});

// SEASON 7 PLAYOFF HELPERS

const PLAYOFF_BEST_OF = {
  eliminators: 1,
  semiFinals: 3,
  finals: 5,
  grandFinal: 7
};

const PLAYOFF_MATCH_IDS = {
  eliminators: ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"],
  semiFinals: ["SF1", "SF2", "SF3", "SF4"],
  finals: ["Final 1", "Final 2"],
  grandFinal: ["Grand Final"]
};

const PLAYOFF_MAPS = [
  "Bermuda",
  "Purgatory",
  "Kalahari",
  "Nexterra"
];

function getScheduleMinute(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return Math.floor(date.getTime() / 60000);
}

function getPlayoffMatch(results, stage, match, team1, team2) {
  const games = results
    .filter(r => r.stage === stage && r.match === match)
    .sort((a, b) => a.gameNumber - b.gameNumber);

  const team1Id = team1?._id?.toString() || null;
  const team2Id = team2?._id?.toString() || null;

  const team1Wins = games.filter(
    r => r.winnerId.toString() === team1Id
  ).length;

  const team2Wins = games.filter(
    r => r.winnerId.toString() === team2Id
  ).length;

  const requiredWins = Math.ceil(
    PLAYOFF_BEST_OF[stage] / 2
  );

  let winner = null;
  let winnerId = null;

  if (team1Wins >= requiredWins) {
    winner = team1.teamName;
    winnerId = team1Id;
  } else if (team2Wins >= requiredWins) {
    winner = team2.teamName;
    winnerId = team2Id;
  }

  return {
    match,
    team1: team1?.teamName || `${match} Team 1`,
    team2: team2?.teamName || `${match} Team 2`,
    team1Id,
    team2Id,
    team1Logo: team1?.teamLogo || null,
    team2Logo: team2?.teamLogo || null,
    score1: team1Wins,
    score2: team2Wins,
    winner,
    winnerId,
    games
  };
}

async function buildSeason7Playoffs() {
  const registrations = await Registration.find({
    group: { $in: ["A", "B"] }
  })
    .select("_id teamName teamLogo group")
    .lean();

  const results = await MatchResults.find({
    group: { $in: ["A", "B"] }
  }).lean();

  const settings = await TournamentSettings.findOne().lean();

  const season = await Season.findOne({
    seasonNumber: 7
  }).lean();

  const savedResults = season?.playoffs?.results || [];

  const savedSchedules = Array.isArray(season?.playoffs?.schedules)
    ? season.playoffs.schedules
    : [];

  const groups = { A: [], B: [] };

  for (const group of ["A", "B"]) {
    const savedGroup = results.find(
      r => r.group === group
    );

    const savedTeams = savedGroup?.teams || [];

    const groupTeams = registrations
      .filter(team => team.group === group)
      .map(team => {
        const score = savedTeams.find(
          s =>
            s.registrationId?.toString() ===
            team._id.toString()
        );

        return {
          _id: team._id,
          teamName: team.teamName,
          teamLogo: team.teamLogo,
          played: (score?.won || 0) + (score?.lost || 0),
          won: score?.won || 0,
          lost: score?.lost || 0,
          roundsPoints: score?.roundsPoints || 0,
          totalPoints: score?.totalPoints || 0
        };
      });

    const { previousRanks } = buildStandingsContext(
      groupTeams,
      savedGroup?.history || []
    );

    groups[group] = groupTeams.sort((a, b) =>
      compareStandings(a, b, previousRanks)
    );
  }

  const requiredA = settings?.groupAMatches;
  const requiredB = settings?.groupBMatches;

  const unlocked =
    groups.A.length === 13 &&
    groups.B.length === 13 &&
    Number.isInteger(requiredA) &&
    Number.isInteger(requiredB) &&
    groups.A.every(t => t.played === requiredA) &&
    groups.B.every(t => t.played === requiredB);

  if (!unlocked) {
    return {
      unlocked: false,
      groups,
      savedResults,
      schedules: savedSchedules,
      requiredMatches: {
        groupA: requiredA,
        groupB: requiredB
      }
    };
  }

  const getWinner = (stage, match, team1, team2) => {
    if (!team1 || !team2) return null;

    return getPlayoffMatch(
      savedResults,
      stage,
      match,
      team1,
      team2
    );
  };

  // ELIMINATORS: Group A rank 1-8 vs Group B rank 8-1
  const eliminators = Array.from(
    { length: 8 },
    (_, i) =>
      getWinner(
        "eliminators",
        `E${i + 1}`,
        groups.A[i],
        groups.B[7 - i]
      )
  );

  // SEMI FINALS
  const semiPairs = [
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7]
  ];

  const semiFinals = semiPairs.map((pair, i) => {
    const e1 = eliminators[pair[0]];
    const e2 = eliminators[pair[1]];

    const team1 = e1?.winnerId
      ? registrations.find(
          t => t._id.toString() === e1.winnerId
        )
      : null;

    const team2 = e2?.winnerId
      ? registrations.find(
          t => t._id.toString() === e2.winnerId
        )
      : null;

    return getWinner(
      "semiFinals",
      `SF${i + 1}`,
      team1,
      team2
    ) || {
      match: `SF${i + 1}`,
      team1: team1?.teamName || `E${pair[0] + 1} Winner`,
      team2: team2?.teamName || `E${pair[1] + 1} Winner`,
      team1Id: team1?._id?.toString() || null,
      team2Id: team2?._id?.toString() || null,
      team1Logo: team1?.teamLogo || null,
      team2Logo: team2?.teamLogo || null,
      score1: 0,
      score2: 0,
      winner: null,
      winnerId: null,
      games: []
    };
  });

  // FINALS
  const finalPairs = [
    [0, 3],
    [1, 2]
  ];

  const finals = finalPairs.map((pair, i) => {
    const sf1 = semiFinals[pair[0]];
    const sf2 = semiFinals[pair[1]];

    const team1 = sf1?.winnerId
      ? registrations.find(
          t => t._id.toString() === sf1.winnerId
        )
      : null;

    const team2 = sf2?.winnerId
      ? registrations.find(
          t => t._id.toString() === sf2.winnerId
        )
      : null;

    return getWinner(
      "finals",
      `Final ${i + 1}`,
      team1,
      team2
    ) || {
      match: `Final ${i + 1}`,
      team1: team1?.teamName || `SF${pair[0] + 1} Winner`,
      team2: team2?.teamName || `SF${pair[1] + 1} Winner`,
      team1Id: team1?._id?.toString() || null,
      team2Id: team2?._id?.toString() || null,
      team1Logo: team1?.teamLogo || null,
      team2Logo: team2?.teamLogo || null,
      score1: 0,
      score2: 0,
      winner: null,
      winnerId: null,
      games: []
    };
  });

  // GRAND FINAL
  const final1Winner = finals[0]?.winnerId
    ? registrations.find(
        t => t._id.toString() === finals[0].winnerId
      )
    : null;

  const final2Winner = finals[1]?.winnerId
    ? registrations.find(
        t => t._id.toString() === finals[1].winnerId
      )
    : null;

  const grandFinal =
    getWinner(
      "grandFinal",
      "Grand Final",
      final1Winner,
      final2Winner
    ) || {
      match: "Grand Final",
      team1: final1Winner?.teamName || "Final 1 Winner",
      team2: final2Winner?.teamName || "Final 2 Winner",
      team1Id: final1Winner?._id?.toString() || null,
      team2Id: final2Winner?._id?.toString() || null,
      team1Logo: final1Winner?.teamLogo || null,
      team2Logo: final2Winner?.teamLogo || null,
      score1: 0,
      score2: 0,
      winner: null,
      winnerId: null,
      games: []
    };

  // Attach each saved schedule to its bracket match so every card can show
  // the date, time and assigned person without another lookup on the client.
  const attachSchedules = (matches, stage) =>
    matches.map(item => ({
      ...item,
      schedule:
        savedSchedules.find(
          schedule =>
            schedule.stage === stage &&
            schedule.match === item.match
        ) || null
    }));

  return {
    unlocked: true,
    groups,
    schedules: savedSchedules,
    eliminators: attachSchedules(eliminators, "eliminators"),
    semiFinals: attachSchedules(semiFinals, "semiFinals"),
    finals: attachSchedules(finals, "finals"),
    grandFinal: {
      ...grandFinal,
      schedule:
        savedSchedules.find(
          schedule =>
            schedule.stage === "grandFinal" &&
            schedule.match === grandFinal.match
        ) || null
    }
  };
}

// Return every playoff stage in bracket order so callers can walk the
// stages without hardcoding the round layout.
function getSeason7PlayoffStageEntries(bracket) {
  return [
    {
      stage: "eliminators",
      label: "Eliminators",
      matches: bracket.eliminators || []
    },
    {
      stage: "semiFinals",
      label: "Semi Finals",
      matches: bracket.semiFinals || []
    },
    {
      stage: "finals",
      label: "Finals",
      matches: bracket.finals || []
    },
    {
      stage: "grandFinal",
      label: "Grand Final",
      matches: bracket.grandFinal ? [bracket.grandFinal] : []
    }
  ];
}

function getSeason7PlayoffMatchLabel(stage, matchId) {
  const number = String(matchId || "").replace(/\D/g, "");

  if (stage === "eliminators") return `Eliminator ${number || 1}`;
  if (stage === "semiFinals") return `Semi Final ${number || 1}`;
  if (stage === "finals") return `Final ${number || 1}`;
  return "Grand Final";
}

// Work out where a team's playoff run ended. Champion and runner-up are
// deliberately not labelled as eliminated.
function getSeason7PlayerElimination(bracket, playerId) {
  const stageEntries = getSeason7PlayoffStageEntries(bracket);
  const appearances = [];

  stageEntries.forEach(({ stage, label, matches }) => {
    matches.forEach(match => {
      if (match.team1Id === playerId || match.team2Id === playerId) {
        appearances.push({ stage, label, match });
      }
    });
  });

  if (!appearances.length) {
    return {
      stage: "league",
      stageLabel: "League Stage",
      title: "SEASON 7 · ELIMINATED",
      message:
        "Your team did not qualify for the Season 7 playoffs. Thank you for competing."
    };
  }

  // Reaching the Grand Final means the team is the champion or runner-up.
  if (appearances.some(item => item.stage === "grandFinal")) {
    return null;
  }

  const deepest = appearances[appearances.length - 1];

  if (
    deepest.match.winnerId &&
    deepest.match.winnerId !== playerId
  ) {
    return {
      stage: deepest.stage,
      stageLabel: deepest.label,
      title: `SEASON 7 · ELIMINATED IN ${deepest.label.toUpperCase()}`,
      message: `Your team's Season 7 playoff run ended in the ${deepest.label}. Thank you for competing.`
    };
  }

  return null;
}

// PUBLIC: GET SEASON 7 PLAYOFF BRACKET

app.get("/api/season7/playoffs", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const bracket = await buildSeason7Playoffs();

    if (!bracket.unlocked) {
      return res.json({
        unlocked: false,
        message: "All teams must complete their league matches.",
        requiredMatches: bracket.requiredMatches,
        groups: bracket.groups,
        schedules: bracket.schedules || [],
        eliminators: [],
        semiFinals: [],
        finals: [],
        grandFinal: null
      });
    }

    return res.json({
      unlocked: true,
      message: "Playoffs unlocked.",
      groups: bracket.groups,
      schedules: bracket.schedules || [],
      eliminators: bracket.eliminators,
      semiFinals: bracket.semiFinals,
      finals: bracket.finals,
      grandFinal: bracket.grandFinal
    });

  } catch (error) {
    console.error("Season 7 playoffs error:", error);

    return res.status(500).json({
      message: "Could not load Season 7 playoffs."
    });
  }
});


// ADMIN: SAVE SEASON 7 PLAYOFF GAME RESULT

app.post(
  "/api/admin/season7/playoffs/result",
  verifyAdmin,
  async (req, res) => {
    try {
      const {
        stage,
        match,
        gameNumber,
        winnerId,
        loserId,
        loserRounds
      } = req.body || {};

      const validMatches = {
        eliminators: ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"],
        semiFinals: ["SF1", "SF2", "SF3", "SF4"],
        finals: ["Final 1", "Final 2"],
        grandFinal: ["Grand Final"]
      };

      if (
        !validMatches[stage] ||
        !validMatches[stage].includes(match)
      ) {
        return res.status(400).json({
          message: "Invalid playoff stage or match."
        });
      }

      if (
        !Number.isInteger(gameNumber) ||
        gameNumber < 1 ||
        gameNumber > PLAYOFF_BEST_OF[stage]
      ) {
        return res.status(400).json({
          message: "Invalid game number."
        });
      }

      if (
        !mongoose.isValidObjectId(winnerId) ||
        !mongoose.isValidObjectId(loserId) ||
        winnerId === loserId
      ) {
        return res.status(400).json({
          message: "Select valid winner and loser."
        });
      }

      if (
        !Number.isInteger(loserRounds) ||
        loserRounds < 0 ||
        loserRounds > 7
      ) {
        return res.status(400).json({
          message: "Loser rounds must be between 0 and 7."
        });
      }

      const bracket = await buildSeason7Playoffs();

      if (!bracket.unlocked) {
        return res.status(403).json({
          message: "Season 7 playoffs are not unlocked yet."
        });
      }

      const stageMatches = {
        eliminators: bracket.eliminators,
        semiFinals: bracket.semiFinals,
        finals: bracket.finals,
        grandFinal: [bracket.grandFinal]
      };

      const currentMatch = stageMatches[stage].find(
        item => item.match === match
      );

      if (
        !currentMatch ||
        !currentMatch.team1Id ||
        !currentMatch.team2Id
      ) {
        return res.status(400).json({
          message: "Both teams for this match are not available yet."
        });
      }

      const selectedTeams = [
        currentMatch.team1Id,
        currentMatch.team2Id
      ];

      if (
        !selectedTeams.includes(winnerId) ||
        !selectedTeams.includes(loserId)
      ) {
        return res.status(400).json({
          message: "Selected teams do not belong to this playoff match."
        });
      }

      const season = await Season.findOneAndUpdate(
        { seasonNumber: 7 },
        {
          $setOnInsert: {
            seasonNumber: 7,
            title: "Season 7",
            status: "Live",
            standings: [],
            matches: [],
            playoffs: { results: [] }
          }
        },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true
        }
      );

      if (!season.playoffs) {
        season.playoffs = { results: [] };
      }

      const playoffResults = season.playoffs.results || [];

      const existingGames = playoffResults
        .filter(r => r.stage === stage && r.match === match)
        .sort((a, b) => a.gameNumber - b.gameNumber);

      const requiredWins = Math.ceil(
        PLAYOFF_BEST_OF[stage] / 2
      );

      const team1Wins = existingGames.filter(
        r => r.winnerId.toString() === currentMatch.team1Id
      ).length;

      const team2Wins = existingGames.filter(
        r => r.winnerId.toString() === currentMatch.team2Id
      ).length;

      if (
        team1Wins >= requiredWins ||
        team2Wins >= requiredWins
      ) {
        return res.status(409).json({
          message: "This playoff series is already completed."
        });
      }

      if (gameNumber !== existingGames.length + 1) {
        return res.status(400).json({
          message: `Enter Game ${existingGames.length + 1} next.`
        });
      }

      const registrations = await Registration.find({
        _id: { $in: [winnerId, loserId] }
      }).select("_id teamName");

      if (registrations.length !== 2) {
        return res.status(400).json({
          message: "Playoff teams not found."
        });
      }

      const winner = registrations.find(
        t => t._id.toString() === winnerId
      );

      const loser = registrations.find(
        t => t._id.toString() === loserId
      );

      playoffResults.push({
        stage,
        match,
        gameNumber,
        winnerId,
        loserId,
        winner: winner.teamName,
        loser: loser.teamName,
        winnerRounds: 8,
        loserRounds,
        createdAt: new Date()
      });

      season.playoffs.results = playoffResults;
      season.markModified("playoffs");

      await season.save();

      return res.json({
        success: true,
        message: "Playoff result saved successfully."
      });

    } catch (error) {
      console.error("Playoff result error:", error);

      return res.status(500).json({
        message: "Could not save playoff result."
      });
    }
  }
);

// ADMIN: Schedule a Season 7 playoff match.
// Playoffs can only be scheduled after the league stage is complete, because
// that is the point where every playoff team is known.
app.post(
  "/api/admin/season7/playoffs/schedule",
  verifyAdmin,
  async (req, res) => {
    try {
      const { stage, match, matchDate, assignedTo, maps } = req.body || {};

      if (!PLAYOFF_MATCH_IDS[stage] || !PLAYOFF_MATCH_IDS[stage].includes(match)) {
        return res.status(400).json({
          message: "Invalid playoff stage or match."
        });
      }

      if (!assignedTo || !assignedTo.trim()) {
        return res.status(400).json({
          message: "Assigned To is required."
        });
      }

      const requiredMaps = PLAYOFF_BEST_OF[stage];
      if (!Array.isArray(maps) || maps.length !== requiredMaps || !maps.every(map => PLAYOFF_MAPS.includes(map))) {
        return res.status(400).json({
          message: `Please select ${requiredMaps} valid maps.`
        });
      }

      const scheduledDate = new Date(matchDate);
      if (
        !matchDate ||
        Number.isNaN(scheduledDate.getTime()) ||
        scheduledDate.getTime() <= Date.now()
      ) {
        return res.status(400).json({
          message: "Select a valid future match date and time."
        });
      }

      const settings = await TournamentSettings.findOne();

      if (
        !settings ||
        settings.registrationOpen ||
        !settings.tournamentStarted
      ) {
        return res.status(403).json({
          message:
            "Playoff scheduling is allowed only after the tournament has started."
        });
      }

      const bracket = await buildSeason7Playoffs();

      if (!bracket.unlocked) {
        return res.status(403).json({
          message: "Season 7 playoffs are not unlocked yet."
        });
      }

      const season = await Season.findOneAndUpdate(
        { seasonNumber: 7 },
        {
          $setOnInsert: {
            seasonNumber: 7,
            title: "Season 7",
            status: "Live",
            standings: [],
            matches: [],
            playoffs: { results: [], schedules: [] }
          }
        },
        {
          new: true,
          upsert: true,
          setDefaultsOnInsert: true
        }
      );

      if (!season.playoffs) {
        season.playoffs = { results: [], schedules: [] };
      }

      const schedules = Array.isArray(season.playoffs.schedules)
        ? season.playoffs.schedules
        : [];

      const trimmedAssignedTo = assignedTo.trim();
      const existing = schedules.find(
        schedule => schedule.stage === stage && schedule.match === match
      );

      const scheduledMinute = getScheduleMinute(scheduledDate);
      const conflict = schedules.find(schedule => {
        if (schedule.stage === stage && schedule.match === match) {
          return false;
        }

        return (
          schedule.matchDate &&
          getScheduleMinute(schedule.matchDate) === scheduledMinute
        );
      });

      if (conflict) {
        return res.status(409).json({
          message:
            "Another match is already scheduled at this date and time. " +
            "Please choose a different time."
        });
      }

      if (existing) {
        existing.matchDate = scheduledDate;
        existing.assignedTo = trimmedAssignedTo;
        existing.maps = maps;
        existing.updatedAt = new Date();

        season.playoffs.schedules = schedules;
        season.markModified("playoffs");
        await season.save();

        return res.json({
          success: true,
          message: "Playoff schedule updated successfully.",
          schedules
        });
      }

      schedules.push({
        _id: new mongoose.Types.ObjectId(),
        stage,
        match,
        matchDate: scheduledDate,
        assignedTo: trimmedAssignedTo,
        maps,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      season.playoffs.schedules = schedules;
      season.markModified("playoffs");
      await season.save();

      return res.status(201).json({
        success: true,
        message: "Playoff match scheduled successfully.",
        schedules
      });
    } catch (error) {
      console.error("Scheduling playoff match failed:", error.message);

      return res.status(500).json({
        message: "Could not schedule the playoff match."
      });
    }
  }
);

// ADMIN: Update a saved Season 7 playoff schedule (date, time, assigned person).
app.put(
  "/api/admin/season7/playoffs/schedule/:id",
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { matchDate, assignedTo, maps } = req.body || {};

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ message: "Invalid schedule ID." });
      }

      if (!assignedTo || !assignedTo.trim()) {
        return res.status(400).json({ message: "Assigned To is required." });
      }

      const scheduledDate = new Date(matchDate);

      if (
        !matchDate ||
        Number.isNaN(scheduledDate.getTime()) ||
        scheduledDate.getTime() <= Date.now()
      ) {
        return res.status(400).json({
          message: "Select a valid future match date and time."
        });
      }

      const season = await Season.findOne({ seasonNumber: 7 });

      if (!season || !season.playoffs) {
        return res.status(404).json({ message: "Playoff schedule not found." });
      }

      const schedules = Array.isArray(season.playoffs.schedules)
        ? season.playoffs.schedules
        : [];

      const schedule = schedules.find(
        item => String(item._id) === String(id)
      );

      if (!schedule) {
        return res.status(404).json({ message: "Playoff schedule not found." });
      }

      const requiredMaps = PLAYOFF_BEST_OF[schedule.stage];
      if (!Array.isArray(maps) || maps.length !== requiredMaps || !maps.every(map => PLAYOFF_MAPS.includes(map))) {
        return res.status(400).json({
          message: `Please select ${requiredMaps} valid maps.`
        });
      }
      const scheduledMinute = getScheduleMinute(scheduledDate);
      const conflict = schedules.find(item => {
        if (String(item._id) === String(id) || !item.matchDate) {
          return false;
        }

        return getScheduleMinute(item.matchDate) === scheduledMinute;
      });

      if (conflict) {
        return res.status(409).json({
          message:
            "Another match is already scheduled at this date and time. " +
            "Please choose a different time."
        });
      }

      schedule.matchDate = scheduledDate;
      schedule.assignedTo = assignedTo.trim();
      schedule.maps = maps;
      schedule.updatedAt = new Date();

      season.playoffs.schedules = schedules;
      season.markModified("playoffs");
      await season.save();

      return res.json({
        success: true,
        message: "Playoff schedule updated successfully.",
        schedules
      });
    } catch (error) {
      console.error("Updating playoff schedule failed:", error.message);

      return res.status(500).json({
        message: "Could not update the playoff schedule."
      });
    }
  }
);

// ADMIN: Delete a saved Season 7 playoff schedule.
app.delete(
  "/api/admin/season7/playoffs/schedule/:id",
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ message: "Invalid schedule ID." });
      }

      const season = await Season.findOne({ seasonNumber: 7 });

      if (!season || !season.playoffs) {
        return res.status(404).json({ message: "Playoff schedule not found." });
      }

      const schedules = Array.isArray(season.playoffs.schedules)
        ? season.playoffs.schedules
        : [];

      const nextSchedules = schedules.filter(
        item => String(item._id) !== String(id)
      );

      if (nextSchedules.length === schedules.length) {
        return res.status(404).json({ message: "Playoff schedule not found." });
      }

      season.playoffs.schedules = nextSchedules;
      season.markModified("playoffs");
      await season.save();

      return res.json({
        success: true,
        message: "Playoff schedule deleted successfully.",
        schedules: nextSchedules
      });
    } catch (error) {
      console.error("Deleting playoff schedule failed:", error.message);

      return res.status(500).json({
        message: "Could not delete the playoff schedule."
      });
    }
  }
);

// Reverts every point change that a single history entry applied.
// Returns an error message when the reversal is not safe, otherwise null.
function revertHistoryEntry(result, entry) {
  if (entry.type === "tieBreaker") {
    const team1 = result.teams.find(
      team => team.registrationId.toString() === entry.team1Id?.toString()
    );
    const team2 = result.teams.find(
      team => team.registrationId.toString() === entry.team2Id?.toString()
    );

    if (!team1 || !team2 || team1.lost < 1 || team2.lost < 1) {
      return "Cannot safely undo this tie breaker.";
    }

    team1.lost -= 1;
    team1.roundsPoints -= entry.team1RoundPoints || 0;
    team2.lost -= 1;
    team2.roundsPoints -= entry.team2RoundPoints || 0;

    // totalPoints remain unchanged.
    return null;
  }

  const winner = result.teams.find(
    team => team.registrationId.toString() === entry.winnerId?.toString()
  );
  const loser = result.teams.find(
    team => team.registrationId.toString() === entry.loserId?.toString()
  );

  if (!winner || !loser || winner.won < 1 || loser.lost < 1) {
    return "Cannot safely undo this match.";
  }

  const roundPoints = entry.winnerRoundPoints || 0;

  winner.won -= 1;
  winner.roundsPoints -= roundPoints;
  winner.totalPoints = winner.won * 4;
  loser.lost -= 1;
  loser.roundsPoints += roundPoints;
  loser.totalPoints = loser.won * 4;

  return null;
}

app.post("/api/admin/standings/:group/undo", verifyAdmin, async (req, res) => {
  try {
    const group = req.params.group;
    if (!["A", "B"].includes(group)) {
      return res.status(400).json({
        message: "Group must be A or B."
      });
    }

    const result = await MatchResults.findOne({ group });

    if (!result || result.history.length === 0) {
      return res.status(404).json({
        message: "No match history available to undo."
      });
    }

    const lastMatch = result.history[result.history.length - 1];
    const revertError = revertHistoryEntry(result, lastMatch);

    if (revertError) {
      return res.status(409).json({ message: revertError });
    }

    result.history.pop();
    await result.save();
    
    return res.json({
      message: "Last match undone successfully.",
      group,
      teams: result.teams,
      history: result.history
    });
  } catch (error) {
    console.error("Undo match failed:", error.message);
    return res.status(500).json({
      message: "Could not undo the last match."
    });
  }
});

// ADMIN: List the latest point entries of a group, newest first.
app.get("/api/admin/standings/:group/history", verifyAdmin, async (req, res) => {
  try {
    const group = req.params.group;

    if (!["A", "B"].includes(group)) {
      return res.status(400).json({ message: "Group must be A or B." });
    }

    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit =
      Number.isInteger(requestedLimit) && requestedLimit > 0
        ? Math.min(requestedLimit, 50)
        : 10;

    const result = await MatchResults.findOne({ group }).lean();

    if (!result) {
      return res
        .set("Cache-Control", "no-store")
        .json({ group, total: 0, entries: [], teams: [] });
    }

    const teamNames = new Map(
      (result.teams || []).map(team => [
        team.registrationId.toString(),
        team.teamName
      ])
    );

    const history = result.history || [];
    const start = Math.max(0, history.length - limit);

    const entries = history.slice(start).map((entry, offset) => {
      const isTieBreaker = entry.type === "tieBreaker";
      const team1Id = (
        isTieBreaker ? entry.team1Id : entry.winnerId
      )?.toString();
      const team2Id = (
        isTieBreaker ? entry.team2Id : entry.loserId
      )?.toString();

      return {
        _id: entry._id ? entry._id.toString() : null,
        position: start + offset + 1,
        type: isTieBreaker ? "tieBreaker" : "match",
        createdAt: entry.createdAt || null,
        team1Id,
        team2Id,
        team1Name:
          teamNames.get(team1Id) || (isTieBreaker ? "Team 1" : "Winner"),
        team2Name:
          teamNames.get(team2Id) || (isTieBreaker ? "Team 2" : "Loser"),
        team1RoundPoints: isTieBreaker
          ? entry.team1RoundPoints || 0
          : entry.winnerRoundPoints || 0,
        team2RoundPoints: isTieBreaker
          ? entry.team2RoundPoints || 0
          : entry.loserRoundPoints || 0,
        loserRounds: isTieBreaker ? null : entry.loserRounds
      };
    });

    return res.set("Cache-Control", "no-store").json({
      group,
      total: history.length,
      entries: entries.reverse(),
      teams: result.teams
    });
  } catch (error) {
    console.error("Loading match history failed:", error.message);

    return res.status(500).json({
      message: "Could not load the latest entries."
    });
  }
});

// ADMIN: Permanently delete one point entry and revert its points so the
// score can be entered again.
app.delete(
  "/api/admin/standings/:group/history/:entryId",
  verifyAdmin,
  async (req, res) => {
    try {
      const { group, entryId } = req.params;

      if (!["A", "B"].includes(group)) {
        return res.status(400).json({ message: "Group must be A or B." });
      }

      if (!mongoose.isValidObjectId(entryId)) {
        return res.status(400).json({ message: "Invalid entry ID." });
      }

      const result = await MatchResults.findOne({ group });

      if (!result || result.history.length === 0) {
        return res.status(404).json({
          message: "No match history available to delete."
        });
      }

      const entryIndex = result.history.findIndex(
        entry => entry._id && entry._id.toString() === entryId
      );

      if (entryIndex === -1) {
        return res.status(404).json({ message: "Entry not found." });
      }

      const entry = result.history[entryIndex];
      const revertError = revertHistoryEntry(result, entry);

      if (revertError) {
        return res.status(409).json({ message: revertError });
      }

      result.history.splice(entryIndex, 1);
      await result.save();

      return res.json({
        message: "Entry deleted permanently. The score can be entered again.",
        group,
        teams: result.teams,
        history: result.history
      });
    } catch (error) {
      console.error("Deleting match entry failed:", error.message);

      return res.status(500).json({
        message: "Could not delete the entry."
      });
    }
  }
);

function getCloudinaryPublicId(registration) {
  // Use the stored Cloudinary ID for new registrations.
  if (registration.teamLogoPublicId) {
    return registration.teamLogoPublicId;
  }

  // Support older registrations without a stored public ID.
  try {
    const url = new URL(registration.teamLogo);
    const marker = "/upload/";
    const uploadIndex = url.pathname.indexOf(marker);

    if (uploadIndex === -1) {
      return null;
    }

    let imagePath = url.pathname.substring(
      uploadIndex + marker.length
    );

    const segments = imagePath.split("/");

    // Remove an optional Cloudinary transformation segment.
    if (segments[0] && /^(?:[a-z]\w*_[^/]+,)*(?:c_[^/]+|w_[^/]+|h_[^/]+|q_[^/]+|f_[^/]+|t_[^/]+|e_[^/]+|ar_[^/]+|g_[^/]+|r_[^/]+|a_[^/]+|b_[^/]+|d_[^/]+|fl_[^/]+)(?:,.*)?$/i.test(segments[0])) {
      segments.shift();
    }

    imagePath = segments.join("/");

    // Remove the version number, such as v1234567890/.
    imagePath = imagePath.replace(/^v\d+\//, "");

    // Remove the image extension.
    return imagePath.replace(/\.[^/.]+$/, "");
  } catch (error) {
    return null;
  }
}

// ADMIN: Delete registration and its Cloudinary logo
app.delete("/api/admin/registrations/:id", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid registration ID."
      });
    }

    const registration = await Registration.findById(id);

    if (!registration) {
      return res.status(404).json({
        message: "Registration not found."
      });
    }

    const publicId = getCloudinaryPublicId(registration);

    if (!publicId) {
      return res.status(500).json({
        message: "Could not identify the logo. Registration was not deleted."
      });
    }

    // Delete the image from Cloudinary first.
    const cloudResult = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image", invalidate: true
    });
    
    if (cloudResult.result !== "ok" && cloudResult.result !== "not found") {
      console.error("Cloudinary deletion failed:", cloudResult);
      return res.status(502).json({
        message: "Logo deletion failed. The registration was kept."
      });
    }

    // Remove the registration from MongoDB.
    await Registration.findByIdAndDelete(id);

    return res.json({
      message: "Registration and team logo deleted successfully.", deletedId: id
    });
  } catch (error) {
    console.error("Delete error:", error.message);
    return res.status(500).json({
      message: "Could not complete the deletion."
    });
  }
});

// Error handler for uploads and other middleware errors
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message: "Logo upload failed. Maximum file size is 5 MB."
    });
  }

  if (error) {
    return res.status(400).json({
      message: error.message || "Something went wrong."
    });
  }

  return next();
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
