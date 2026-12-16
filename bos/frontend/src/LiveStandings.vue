<template>
  <div class="standings-page">
    <header>
      <h1>BATTLE OF SNIPERS</h1>
      <h2>SEASON 7</h2>
      <p :class="{ 'verified-subtitle': verified }"> {{ verified ? "LIVE TOURNAMENT STANDINGS" : "PLAYER VERIFICATION" }} </p>
    </header>

    <!-- Step 1: Verify FF UID -->
    <section v-if="!verified" class="standings-card">
      <h3>Verify Your FF UID</h3>
      <p>Enter your registered Free Fire UID to continue.</p>
      <form @submit.prevent="verifyUid">
        <input v-model="ffUid" type="text" inputmode="numeric" maxlength="20" placeholder="Enter Free Fire UID" autocomplete="off" required 
        @input="ffUid = ffUid.replace(/[^0-9]/g, '')" />
        <label class="remember-uid">  
          <input type="checkbox" v-model="rememberUid" @change="handleRememberChange"/>  
          <span>Remember Me</span>
        </label>
        <button type="submit" :disabled="loading">
          {{ loading ? "VERIFYING..." : "VERIFY & VIEW STANDINGS" }}
        </button>
      </form>
      <p v-if="message" class="error-message">{{ message }}</p>
    </section>

    <!-- Step 2: Show only after successful verification -->
    <section v-else class="standings-card">
      <div v-if="seasonView === 'dashboard'">
        <h3 class="verified-success-title">UID Verified Successfully!</h3>
        <div class="player-details">
          <div class="player-info-row">
            <p><strong>Player: </strong>{{ playerName }}</p>
            <button class="page-back-btn" @click="goBack"> Back </button>
          </div>
          <p><strong>FF UID: </strong>{{ verifiedUid }}</p>
          <p><strong>Team: </strong>{{ teamName }}</p>
          <p><strong>Group: </strong>{{ playerGroup ? `GROUP ${playerGroup}` : "NOT ASSIGNED YET" }}</p>
        </div>
        <div class="scheduled-matches-section">
          <h2>Scheduled Matches</h2>
          <div class="scheduled-matches-tabs">
            <button type="button" :class="{ active: activeMatchTab === 'upcoming' }" @click="activeMatchTab = 'upcoming'"> Upcoming </button>
            <button type="button" :class="{ active: activeMatchTab === 'past' }" @click="activeMatchTab = 'past'"> Past </button>
          </div>
          <div
            v-if="playerElimination && activeMatchTab === 'upcoming'"
            class="player-elimination-notice"
          >
            <span class="player-elimination-kicker">
              {{ playerElimination.stageLabel }}
            </span>
            <strong class="player-elimination-title">
              {{ playerElimination.title }}
            </strong>
            <p class="player-elimination-message">
              {{ playerElimination.message }}
            </p>
          </div>
          <p v-if="scheduledMatchesLoading"> Loading scheduled matches... </p>
          <p v-else-if="scheduledMatchesError" class="error-message"> {{ scheduledMatchesError }} </p>
          <p
            v-else-if="
              filteredScheduledMatches.length === 0 &&
              !(activeMatchTab === 'upcoming' && playerElimination)
            "
          >
            {{ activeMatchTab === 'upcoming' ? 'No upcoming matches.' : 'No past matches.' }}
          </p>
          <div v-else-if="filteredScheduledMatches.length" class="scheduled-matches-list">
            <div v-for="match in filteredScheduledMatches" :key="match._id" class="scheduled-match-card" :class="{ 'scheduled-playoff-card': match.isPlayoff }">
              <div class="scheduled-match-header">
                <!-- LEFT: GROUP / PLAYOFF STAGE -->
                <span
                  class="match-group"
                  :class="{ 'match-playoff-stage': match.isPlayoff }"
                >
                  {{ match.isPlayoff ? match.stageLabel : `Group ${match.group}` }}
                </span>
                <!-- CENTER: EXACT DATE AND TIME -->
                <span class="match-exact-date"> {{ 
                new Date(match.matchDate).toLocaleString('en-GB', {                  
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true
               })
               }}
  </span>

  <!-- RIGHT: TOMORROW / TODAY / PAST -->
  <strong
    class="match-relative-day"
    :class="{
      'match-next-day': getMatchDayLabel(match.matchDate) === 'Tomorrow',
      'match-today': getMatchDayLabel(match.matchDate) === 'Today'
    }"
  >
    {{ getMatchDayLabel(match.matchDate) }}
  </strong>
</div>

              <div class="scheduled-match-teams">

  <div class="scheduled-team scheduled-team-left">
    <img
      v-if="match.team1Logo || match.team1Id?.teamLogo"
      :src="match.team1Logo || match.team1Id?.teamLogo"
      :alt="match.team1Name + ' logo'"
      class="scheduled-team-logo"
    />
    <strong>{{ match.team1Name }}</strong>
    <strong
  v-if="match.result"
  class="scheduled-team-score"
>
  {{ match.result.team1Score }}
</strong>
  </div>

  <span class="scheduled-match-vs">VS</span>

  <div class="scheduled-team scheduled-team-right">
    <strong>{{ match.team2Name }}</strong>
    <strong
  v-if="match.result"
  class="scheduled-team-score"
>
  {{ match.result.team2Score }}
</strong>
    <img
      v-if="match.team2Logo || match.team2Id?.teamLogo"
      :src="match.team2Logo || match.team2Id?.teamLogo"
      :alt="match.team2Name + ' logo'"
      class="scheduled-team-logo"
    />
  </div>

</div>
              <p class="scheduled-match-assigned"> Assigned to: {{ match.assignedTo }} </p>
              <div
  v-if="match.maps?.length || match.map"
  class="scheduled-match-map"
>
  🗺 Maps:
  <span v-if="match.maps?.length">
    {{ match.maps.join(" → ") }}
  </span>
  <span v-else>
    {{ match.map }}
  </span>
</div>
            </div>
          </div>
        </div>
        
        <!-- PAST SEASONS BUTTON ON DASHBOARD -->
        <div class="past-seasons-entry">
          <button type="button" class="past-seasons-button" @click="openSeasonsPage">
            <span class="past-seasons-icon">🏆</span>
            <span><strong>PAST SEASONS</strong><small>View completed tournaments</small></span>
          </button>
        </div>
        
        <!-- SEASON 7 PLAYOFFS BUTTON -->
        <div class="past-seasons-entry">
          <button type="button" class="past-seasons-button" @click="openSeason7Playoffs">
            <span class="past-seasons-icon">🏆</span>
            <span><strong>SEASON 7 PLAYOFFS</strong><small>View Season 7 playoff stage</small></span>
          </button>
        </div>

        <div class="player-group-assignment">
          <p class="group-assignment-label">YOUR TEAM GROUP</p>
          <h2 v-if="playerGroup"> YOU ARE ASSIGNED TO <span>GROUP {{ playerGroup }}</span> </h2>
          <h2 v-else> GROUP NOT ASSIGNED YET </h2>
        </div>

        <div class="points-section">
          <div class="points-toolbar">
            <h3>LIVE POINTS TABLE</h3>
            <div class="download-wrapper" ref="downloadWrapper">
              <button
                type="button"
                class="download-trigger download-icon-only"
                :disabled="downloadDisabled"
                aria-haspopup="menu"
                :aria-expanded="downloadMenuOpen ? 'true' : 'false'"
                :aria-label="downloadPreparing ? 'Preparing points table download' : 'Download Points Table'"
                :title="downloadPreparing ? 'Preparing…' : 'Download Points Table'"
                @click="toggleDownloadMenu"
              >
                <svg
                  class="download-icon"
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M12 3v12" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M5 21h14" />
                </svg>
              </button>

              <div v-if="downloadMenuOpen" class="download-menu" role="menu">
                <button
                  v-for="option in downloadOptions"
                  :key="option.scope"
                  type="button"
                  role="menuitem"
                  class="download-option"
                  :disabled="option.disabled"
                  @click="selectDownloadScope(option.scope)"
                >
                  <span class="download-option-label">{{ option.label }}</span>
                  <span class="download-option-sub">{{ option.subtitle }}</span>
                </button>
              </div>
            </div>
          </div>
          <p v-if="downloadError" class="download-error">{{ downloadError }}</p>
          <p v-if="pointsError" class="error-message">{{ pointsError }}</p>
          <div v-for="groupName in ['A', 'B']" :key="groupName" class="points-group">
            <h4>GROUP {{ groupName }}</h4>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Logo</th>
                    <th>Team</th>
                    <th>P</th>
                    <th>W</th>
                    <th>L</th>
                    <th>Round Pts</th>
                    <th>Total Pts</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(team, index) in pointsGroups[groupName]" :key="team.registrationId || team._id || index">
                    <td>{{ index + 1 }}</td>
                    <td class="logo-cell">
                      <img v-if="team.teamLogo" :src="team.teamLogo" :alt="team.teamName + ' logo'" class="points-team-logo"/>
                      <span v-else class="no-logo">—</span>
                    </td>
                    <td>{{ team.teamName }}</td>
                    <td>{{ (team.won || 0) + (team.lost || 0) }}</td>
                    <td>{{ team.won || 0 }}</td>
                    <td>{{ team.lost || 0 }}</td>
                    <td>{{ team.roundsPoints || 0 }}</td>
                    <td class="total-points"> {{ team.totalPoints || 0 }} </td>
                    <td>
  <span
    v-if="team.qualificationStatus === 'Q'"
    class="qualification-badge qualified"
  >
    Q
  </span>

  <span
    v-else-if="team.qualificationStatus === 'E'"
    class="qualification-badge eliminated"
  >
    E
  </span>

  <span
    v-else-if="team.rankChange > 0"
    class="rank-change rank-up"
  >
    ↑ {{ team.rankChange }}
  </span>

  <span
    v-else-if="team.rankChange < 0"
    class="rank-change rank-down"
  >
    ↓ {{ -team.rankChange }}
  </span>

  <span v-else>—</span>
</td>
                  </tr>
                  <tr v-if="pointsGroups[groupName].length === 0">
                    <td colspan="9">No teams in this group yet.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      
<!-- SEASON 7 PLAYOFFS PAGE -->
<div
  v-else-if="seasonView === 'season7-playoffs'"
  class="season-page playoff-section"
>
  <button
    type="button"
    class="season-back-button"
    @click="backToDashboard"
  >
    Back
  </button>

  <div class="playoff-heading">
    <span class="playoff-kicker">BATTLE OF SNIPERS</span>
    <h2>PLAYOFF BRACKET</h2>
    <p>BOS SEASON 7 · ROAD TO CHAMPION</p>
  </div>

  <div
    v-if="season7Playoffs.unlocked && playoffDownloadHasMatches"
    class="playoff-download-toolbar"
  >
    <span class="playoff-download-label">DOWNLOAD PLAYOFFS</span>

    <div
      class="download-wrapper playoff-download-wrapper"
      ref="playoffDownloadWrapper"
    >
      <button
        type="button"
        class="download-trigger download-icon-only"
        :disabled="playoffDownloadPreparing"
        aria-haspopup="menu"
        :aria-expanded="playoffDownloadMenuOpen ? 'true' : 'false'"
        :aria-label="playoffDownloadPreparing ? 'Preparing playoff download' : 'Download Playoff Matches'"
        :title="playoffDownloadPreparing ? 'Preparing…' : 'Download Playoff Matches'"
        @click="togglePlayoffDownloadMenu"
      >
        <svg
          class="download-icon"
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
      </button>

      <div
        v-if="playoffDownloadMenuOpen"
        class="download-menu playoff-download-menu"
        role="menu"
        @click.stop
      >
        <template v-if="!playoffDownloadStage">
          <span class="download-menu-heading">Choose a stage</span>
          <button
            v-for="stage in playoffDownloadStages"
            :key="stage.stage"
            type="button"
            role="menuitem"
            class="download-option"
            :disabled="stage.disabled"
            @click="openPlayoffDownloadStage(stage.stage)"
          >
            <span class="download-option-label">{{ stage.label }}</span>
            <span class="download-option-sub">{{ stage.subtitle }}</span>
          </button>
        </template>

        <template v-else>
          <button
            type="button"
            role="menuitem"
            class="download-option download-option-back"
            @click="backToPlayoffDownloadStages"
          >
            <span class="download-option-label">← All Stages</span>
            <span class="download-option-sub">
              {{ playoffDownloadStageInfo ? playoffDownloadStageInfo.label : "" }}
            </span>
          </button>
          <button
            v-for="option in playoffDownloadMatchOptions"
            :key="option.match"
            type="button"
            role="menuitem"
            class="download-option"
            :disabled="option.disabled"
            @click="selectPlayoffDownload(playoffDownloadStage, option.match)"
          >
            <span class="download-option-label">{{ option.label }}</span>
            <span class="download-option-sub">{{ option.subtitle }}</span>
          </button>
        </template>
      </div>
    </div>
  </div>

  <p v-if="playoffDownloadError" class="download-error">
    {{ playoffDownloadError }}
  </p>

  <p v-if="season7PlayoffsLoading">
    Loading Season 7 playoffs...
  </p>

  <p v-else-if="season7PlayoffsError" class="error-message">
    {{ season7PlayoffsError }}
  </p>

  <template v-else>
    <div v-if="!season7Playoffs.unlocked" class="playoff-match">
      <h3>LEAGUE STAGE IN PROGRESS</h3>
      <p>All 26 teams must complete their required league matches.</p>
      <p>Playoff qualification: TBD</p>
    </div>

    <!-- ELIMINATORS -->
    <h3 class="playoff-stage-heading">ELIMINATORS</h3>
    <div class="season7-match-grid">
      <article
        v-for="match in season7Playoffs.eliminators"
        :key="match.match"
        class="playoff-match"
      >
        <div class="playoff-card-heading">
          <span>Eliminator {{ match.match.replace('E', '') }}</span>
          <span class="playoff-format">BO1</span>
        </div>

        <template v-for="teamKey in ['team1', 'team2']" :key="teamKey">
          <div v-if="teamKey === 'team2'" class="playoff-vs-row">
            <span class="playoff-vs-line"></span>
            <span class="playoff-vs">VS</span>
            <span class="playoff-vs-line"></span>
          </div>
          <div
  class="playoff-team-row"
  :class="{
    'playoff-team-winner': match.winner === match[teamKey]
  }"
>
          <span class="playoff-team-identity">
            <span class="playoff-team-logo-wrap">
              <span class="playoff-team-initials">
                {{ playoffTeamInitials(match[teamKey]) }}
              </span>
              <img
                v-if="match[teamKey + 'Logo']"
                :src="match[teamKey + 'Logo']"
                alt=""
                class="playoff-team-logo"
                @error="hidePosterLogo"
              />
            </span>
            <span class="playoff-team-name">
              {{ match[teamKey] || 'TBD' }}
            </span>
          </span>
          <strong class="playoff-score">
            {{ match[teamKey === 'team1' ? 'score1' : 'score2'] ?? '0' }}
          </strong>
        </div>
        </template>

        <p v-if="match.schedule" class="playoff-schedule-line">
          🗓 {{ formatPlayoffTime(match.schedule.matchDate) }}
          <span v-if="match.schedule.assignedTo">
            · {{ match.schedule.assignedTo }}
          </span>
          <span v-if="match.schedule.map">
            · 🗺 {{ match.schedule.map }}
          </span>
        </p>
      </article>
    </div>

    <!-- SEMI FINALS -->
    <h3 class="playoff-stage-heading">SEMI FINALS</h3>
    <div class="season7-match-grid">
      <article
        v-for="match in season7Playoffs.semiFinals"
        :key="match.match"
        class="playoff-match"
      >
        <div class="playoff-card-heading">
          <span>{{ match.match }}</span>
          <span class="playoff-format">BO3</span>
        </div>

        <template v-for="teamKey in ['team1', 'team2']" :key="teamKey">
          <div v-if="teamKey === 'team2'" class="playoff-vs-row">
            <span class="playoff-vs-line"></span>
            <span class="playoff-vs">VS</span>
            <span class="playoff-vs-line"></span>
          </div>
          <div
  class="playoff-team-row"
  :class="{ 'playoff-team-winner': match.winner === match[teamKey] }"
>
  <span class="playoff-team-identity">
    <span class="playoff-team-logo-wrap">
      <span class="playoff-team-initials">
        {{ playoffTeamInitials(match[teamKey]) }}
      </span>
      <img
        v-if="match[teamKey + 'Logo']"
        :src="match[teamKey + 'Logo']"
        alt=""
        class="playoff-team-logo"
        @error="hidePosterLogo"
      />
    </span>
    <span class="playoff-team-name">{{ match[teamKey] || 'TBD' }}</span>
  </span>
  <strong class="playoff-score">
    {{ match[teamKey === 'team1' ? 'score1' : 'score2'] ?? 0 }}
  </strong>
</div>
        </template>

        <p v-if="match.schedule" class="playoff-schedule-line">
          🗓 {{ formatPlayoffTime(match.schedule.matchDate) }}
          <span v-if="match.schedule.assignedTo">
            · {{ match.schedule.assignedTo }}
          </span>
          <span v-if="match.schedule.maps?.length">
  · 🗺 {{ match.schedule.maps.join(" → ") }}
</span>
<span v-else-if="match.schedule.map">
  · 🗺 {{ match.schedule.map }}
</span>
        </p>
      </article>
    </div>

    <!-- FINALS -->
    <h3 class="playoff-stage-heading">FINALS</h3>
    <div class="season7-match-grid">
      <article
        v-for="match in season7Playoffs.finals"
        :key="match.match"
        class="playoff-match"
      >
        <div class="playoff-card-heading">
          <span>{{ match.match }}</span>
          <span class="playoff-format">BO5</span>
        </div>
        
        <template v-for="teamKey in ['team1', 'team2']" :key="teamKey">
          <div v-if="teamKey === 'team2'" class="playoff-vs-row">
            <span class="playoff-vs-line"></span>
            <span class="playoff-vs">VS</span>
            <span class="playoff-vs-line"></span>
          </div>
          <div
  class="playoff-team-row"
  :class="{
    'playoff-team-winner': match.winner === match[teamKey]
  }"
>
  <span class="playoff-team-identity">
    <span class="playoff-team-logo-wrap">
      <span class="playoff-team-initials">
        {{ playoffTeamInitials(match[teamKey]) }}
      </span>
      <img
        v-if="match[teamKey + 'Logo']"
        :src="match[teamKey + 'Logo']"
        alt=""
        class="playoff-team-logo"
        @error="hidePosterLogo"
      />
    </span>
    <span class="playoff-team-name">{{ match[teamKey] || 'TBD' }}</span>
  </span>
  <strong>
    {{ match[teamKey === 'team1' ? 'score1' : 'score2'] ?? 0 }}
  </strong>
</div>
        </template>

        <p v-if="match.schedule" class="playoff-schedule-line">
          🗓 {{ formatPlayoffTime(match.schedule.matchDate) }}
          <span v-if="match.schedule.assignedTo">
            · {{ match.schedule.assignedTo }}
          </span>
          <span v-if="match.schedule.maps?.length">
  · 🗺 {{ match.schedule.maps.join(" → ") }}
</span>
<span v-else-if="match.schedule.map">
  · 🗺 {{ match.schedule.map }}
</span>
        </p>
      </article>
    </div>

    <!-- GRAND FINAL -->
    <h3 class="playoff-stage-heading">GRAND FINAL</h3>
    <article class="playoff-match grand-final-card">
  <div class="playoff-card-heading grand-final-heading">
    <span>Grand Final</span>
    <span class="playoff-format">BO7</span>
  </div>

  <template v-for="teamKey in ['team1', 'team2']" :key="teamKey">
    <div v-if="teamKey === 'team2'" class="playoff-vs-row playoff-vs-row-final">
      <span class="playoff-vs-line"></span>
      <span class="playoff-vs">VS</span>
      <span class="playoff-vs-line"></span>
    </div>
    <div
    class="final-team-row"
    :class="{
      'playoff-team-winner':
        season7Playoffs.grandFinal?.winner ===
        season7Playoffs.grandFinal?.[teamKey]
    }"
  >
    <span class="playoff-team-identity final-team-identity">
      <span class="playoff-team-logo-wrap">
        <span class="playoff-team-initials">
          {{ playoffTeamInitials(season7Playoffs.grandFinal?.[teamKey]) }}
        </span>
        <img
          v-if="season7Playoffs.grandFinal?.[teamKey + 'Logo']"
          :src="season7Playoffs.grandFinal?.[teamKey + 'Logo']"
          alt=""
          class="playoff-team-logo"
          @error="hidePosterLogo"
        />
      </span>
      <span class="final-team-name">
        {{ season7Playoffs.grandFinal?.[teamKey] || 'TBD' }}
      </span>
    </span>

    <strong>
      {{
        season7Playoffs.grandFinal?.[
          teamKey === 'team1' ? 'score1' : 'score2'
        ] ?? 0
      }}
    </strong>
  </div>
  </template>

  <p
    v-if="season7Playoffs.grandFinal?.schedule"
    class="playoff-schedule-line"
  >
    🗓 {{ formatPlayoffTime(season7Playoffs.grandFinal.schedule.matchDate) }}
    <span v-if="season7Playoffs.grandFinal.schedule.assignedTo">
      · {{ season7Playoffs.grandFinal.schedule.assignedTo }}
    </span>
    <span v-if="season7Playoffs.grandFinal.schedule.maps?.length">
  · 🗺 {{ season7Playoffs.grandFinal.schedule.maps.join(" → ") }}
</span>
<span v-else-if="season7Playoffs.grandFinal.schedule.map">
  · 🗺 {{ season7Playoffs.grandFinal.schedule.map }}
</span>
  </p>

  <div class="champion-panel">
    <span class="champion-trophy">♛</span>

    <span class="champion-label">
      BOS SEASON 7 CHAMPION
    </span>

    <strong>
      {{ season7Playoffs.grandFinal?.winner || 'TBD' }}
    </strong>

    <span class="runner-up-label">
      Runner-up:
      {{
        season7Playoffs.grandFinal?.winner
          ? (
              season7Playoffs.grandFinal.winner ===
              season7Playoffs.grandFinal.team1
                ? season7Playoffs.grandFinal.team2
                : season7Playoffs.grandFinal.team1
            )
          : 'TBD'
      }}
    </span>
  </div>

</article>

  </template>
</div>

      <!-- SEASONS LIST PAGE -->
      <div v-else-if="seasonView === 'seasons'" class="season-page">
        <button type="button" class="season-back-button" @click="backToDashboard"> Back </button>
        <h2>🏆 PAST SEASONS</h2>
        <p v-if="seasonsLoading">Loading seasons...</p>
        <p v-else-if="seasonsError" class="error-message"> {{ seasonsError }} </p>
        <p v-else-if="seasons.length === 0"> No completed seasons available yet. </p>
        <div v-else class="seasons-grid">
          <button  v-for="season in seasons" :key="season._id || season.seasonNumber" type="button" class="season-card" @click="openSeason(season.seasonNumber)">
            <span class="season-card-label">BATTLE OF SNIPERS</span>
            <strong>{{ season.title }}</strong>
            <span class="season-card-status">{{ season.status }}</span>
            <span class="season-card-action">VIEW SEASON </span>
          </button>
        </div>
      </div>
      
      <!-- SELECTED SEASON DETAILS PAGE -->
      <div v-else-if="seasonView === 'details'" class="season-page">
        <button type="button" class="season-back-button" @click="backToSeasons"> Back </button>
        <button type="button" class="season-back-button" @click="openSeasonMatches"> Matches </button>
        <button v-if="hasPlayoffs(selectedSeason) && Number(selectedSeason.seasonNumber) !== 5" type="button" class="season-back-button" @click="openSeasonPlayoffs"> 🏆 Playoffs </button>
        <template v-if="selectedSeason">
          <h2>{{ selectedSeason.title }}</h2>
          <p class="season-page-subtitle">Final Standings</p>
        </template>
        <p v-if="seasonDetailsLoading">Loading season details...</p>
        <p v-else-if="seasonDetailsError" class="error-message"> {{ seasonDetailsError }} </p>
        <!-- SEASON 5: GRAND FINAL INSTEAD OF STANDINGS -->
        <div v-else-if="selectedSeason && Number(selectedSeason.seasonNumber) === 5" class="season-five-final">
          <div class="season-five-final-header">
            <span class="season-five-kicker">BATTLE OF SNIPERS</span>
            <h3>🏆 GRAND FINAL 🏆</h3>
            <span class="season-five-format">BO5</span>
          </div>
          <div class="season-five-date"> TOURNAMENT FINAL </div>
          <div class="season-five-team winner">
            <span>Strange Gaming</span>
            <strong>3</strong>
          </div>
          <div class="season-five-team runner-up">
            <span>MRAK</span>
            <strong>2</strong> 
          </div>
          <div class="season-five-champion">
            <span class="season-five-trophy">♛</span>    
            <span class="season-five-champion-label"> BOS SEASON 5 CHAMPION </span>
            <strong>Strange Gaming</strong>
            <span class="season-five-runner-up"> 🥈 Runner-up: MRAK </span>
          </div>
        </div>
        
        <!-- SEASON 4: GROUP A AND GROUP B -->
        <div v-else-if="selectedSeason && [4, 6].includes(Number(selectedSeason.seasonNumber))" class="season-groups-grid">
          <section v-for="group in getSeasonGroups(selectedSeason)" :key="group.name" class="season-group-table">
            <h3>GROUP {{ group.name }}</h3>
            <div class="season-table-scroll">
              <table class="season-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Team</th>
                    <th v-for="column in getSeasonColumns(selectedSeason)" :key="column.key">{{ column.label }}</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="team in group.teams" :key="`${group.name}-${team.rank}`">
                    <td>{{ team.rank }}</td>
                    <td>{{ team.name }}</td>
                    <td v-for="column in getSeasonColumns(selectedSeason)" :key="column.key">{{ getSeasonStat(team, column.key) }}</td>
                    <td><span v-if="team.status === 'CHAMPION'" class="season-result-badge season-champion"> 🏆 CHAMPION </span>
                      <span v-else-if="team.status === 'RUNNER-UP'" class="season-result-badge season-runner-up"> 🥈 RUNNER-UP </span>
                      <span v-else-if="team.status === 'Q'" class="season-qualification-badge season-qualified"> Q </span>
                      <span v-else-if="team.status === 'E'" class="season-qualification-badge season-eliminated"> E </span>
                      <span v-else-if="Number(team.rank) <= 8" class="season-qualification-badge season-qualified"> Q </span>
                      <span v-else class="season-qualification-badge season-eliminated"> E </span>
                    </td>
                  </tr>

          <tr v-if="group.teams.length === 0">
            <td :colspan="getSeasonColumns(selectedSeason).length + 3">
              No teams in this group yet.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</div>
        <div v-else-if="selectedSeason" class="season-table-scroll">
          <table class="season-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Team</th>
                <th v-for="column in getSeasonColumns(selectedSeason)" :key="column.key"> {{ column.label }} </th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="team in selectedSeason.standings" :key="team.rank">
                <td>{{ team.rank }}</td>
                <td>{{ team.name }}</td>
                <td v-for="column in getSeasonColumns(selectedSeason)" :key="column.key"> {{ getSeasonStat(team, column.key) }} </td>
                <td>
                  <span v-if="team.status === 'CHAMPION'" class="season-result-badge season-champion"> 🏆 CHAMPION </span>
                  <span v-else-if="team.status === 'RUNNER-UP'" class="season-result-badge season-runner-up"> 🥈 RUNNER-UP </span>
                  <span v-else-if="team.status === 'E'" class="season-qualification-badge season-eliminated"> E </span>
                  <span v-else-if="selectedSeason.seasonNumber === 4 && team.status === 'Q'" class="season-qualification-badge season-qualified"> Q </span>
                  <span v-else-if="Number(team.rank) <= 4" class="season-qualification-badge season-qualified"> Q </span>
                  <span v-else class="season-qualification-badge season-eliminated"> E </span>
                </td>
              </tr>
              <tr v-if="!selectedSeason.standings?.length">
                <td :colspan="getSeasonColumns(selectedSeason).length + 3"> 
                  No standings available for this season.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      
      <!-- SEASON 1 AND SEASON 3 PLAYOFF BRACKET -->
      <div v-if="seasonView === 'playoffs' && selectedSeason?.playoffs" class="playoff-section">
        <button type="button" class="season-back-button" @click="backFromPlayoffs"> Back </button>

        <div class="playoff-heading">
          <span class="playoff-kicker">BATTLE OF SNIPERS</span>
          <h2>PLAYOFF BRACKET</h2>
          <p>{{ selectedSeason.title.toUpperCase() }} · ROAD TO CHAMPION</p>
        </div>

        <!-- SEASON 1 FORMAT -->
        <div
          v-if="selectedSeason.seasonNumber === 1"
          class="playoff-bracket season-one-bracket"
        >
          <div class="semi-finals-column">

            <article
              v-for="semi in selectedSeason.playoffs.semiFinals"
              :key="semi.matchNumber"
              class="playoff-match semi-final-card"
            >
              <div class="playoff-card-heading">
                <span>SEMI-FINAL {{ semi.matchNumber }}</span>
                <span class="playoff-format">{{ semi.format }}</span>
              </div>

              <p class="playoff-date">{{ semi.date }}</p>

              <div
                v-for="teamKey in ['team1', 'team2']"
                :key="teamKey"
                class="playoff-team-row"
                :class="{
                  'playoff-team-winner': semi.winner === semi[teamKey]
                }"
              >
                <span class="playoff-team-name">{{ semi[teamKey] }}</span>

                <strong class="playoff-score">
                  {{ semi[teamKey === 'team1' ? 'score1' : 'score2'] }}
                </strong>
              </div>
              <div class="playoff-route-note">
  <span class="route-winner" v-if="semi.winner">
    ✓ {{ semi.winner }} → GRAND FINAL
  </span>

  <span class="route-loser" v-if="semi.winner">
    ✕ {{ semi.winner === semi.team1 ? semi.team2 : semi.team1 }} → ELIMINATED
  </span>
</div>
            </article>

          </div>

          <div class="playoff-connectors" aria-hidden="true">
            <div class="connector-line connector-top"><span>→</span></div>
            <div class="connector-line connector-bottom"><span>→</span></div>
          </div>

          <article
            v-if="selectedSeason.playoffs.grandFinal"
            class="playoff-match grand-final-card"
          >
            <div class="playoff-card-heading grand-final-heading">
              <span>♛ GRAND FINAL ♛</span>
              <span class="playoff-format">
                {{ selectedSeason.playoffs.grandFinal.format }}
              </span>
            </div>

            <p class="playoff-date">
              {{ selectedSeason.playoffs.grandFinal.date }}
            </p>

            <div
              v-for="teamKey in ['team1', 'team2']"
              :key="teamKey"
              class="final-team-row"
              :class="{
                'playoff-team-winner':
                  selectedSeason.playoffs.grandFinal.winner ===
                  selectedSeason.playoffs.grandFinal[teamKey]
              }"
            >
              <span>{{ selectedSeason.playoffs.grandFinal[teamKey] }}</span>
              <strong>
                {{ selectedSeason.playoffs.grandFinal[
                  teamKey === 'team1' ? 'score1' : 'score2'
                ] }}
              </strong>
            </div>

            <div class="champion-panel">
              <span class="champion-trophy">♛</span>
              <span class="champion-label">
                {{ selectedSeason.title.toUpperCase() }} CHAMPION
              </span>
              <strong>{{ selectedSeason.playoffs.grandFinal.winner }}</strong>
              <span class="runner-up-label">
                Runner-up: {{ selectedSeason.playoffs.grandFinal.runnerUp }}
              </span>
            </div>
          </article>
        </div>

        <!-- SEASON 3 FORMAT -->
        <div
          v-else-if="selectedSeason.seasonNumber === 3"
          class="season-three-bracket"
        >

          <!-- ROUND 1: SEMI-FINAL 1 AND ELIMINATOR -->
          <div class="playoff-round-column">

            <article
              class="playoff-match semi-final-card"
            >
              <div class="playoff-card-heading">
                <span>SEMI-FINAL 1</span>
                <span class="playoff-format">
                  {{ selectedSeason.playoffs.semiFinals[0]?.format || 'BO3' }}
                </span>
              </div>

              <p class="playoff-date">
                {{ selectedSeason.playoffs.semiFinals[0]?.date }}
              </p>

              <div
                v-for="teamKey in ['team1', 'team2']"
                :key="teamKey"
                class="playoff-team-row"
                :class="{
                  'playoff-team-winner':
                    selectedSeason.playoffs.semiFinals[0]?.winner ===
                    selectedSeason.playoffs.semiFinals[0]?.[teamKey]
                }"
              >
                <span class="playoff-team-name">
                  {{ selectedSeason.playoffs.semiFinals[0]?.[teamKey] }}
                </span>

                <strong class="playoff-score">
                  {{ selectedSeason.playoffs.semiFinals[0]?.[
                    teamKey === 'team1' ? 'score1' : 'score2'
                  ] }}
                </strong>
              </div>
              <div class="playoff-route-note">
  <span class="route-winner">
    ✓ {{ selectedSeason.playoffs.semiFinals[0]?.winner }} → GRAND FINAL
  </span>
  <span class="route-loser" v-if="selectedSeason.playoffs.semiFinals[0]?.winner">
  ✕ {{
    selectedSeason.playoffs.semiFinals[0].winner === selectedSeason.playoffs.semiFinals[0].team1
      ? selectedSeason.playoffs.semiFinals[0].team2
      : selectedSeason.playoffs.semiFinals[0].team1
  }} → SEMI-FINAL 2
</span>
</div>
            </article>

            <article
              v-if="selectedSeason.playoffs.eliminator"
              class="playoff-match semi-final-card eliminator-card"
            >
              <div class="playoff-card-heading">
                <span>ELIMINATOR</span>
                <span class="playoff-format">
                  {{ selectedSeason.playoffs.eliminator.format || 'BO1' }}
                </span>
              </div>

              <p class="playoff-date">
                {{ selectedSeason.playoffs.eliminator.date }}
              </p>

              <div
                v-for="teamKey in ['team1', 'team2']"
                :key="teamKey"
                class="playoff-team-row"
                :class="{
                  'playoff-team-winner':
                    selectedSeason.playoffs.eliminator.winner ===
                    selectedSeason.playoffs.eliminator[teamKey]
                }"
              >
                <span class="playoff-team-name">
                  {{ selectedSeason.playoffs.eliminator[teamKey] }}
                </span>

                <strong class="playoff-score">
                  {{ selectedSeason.playoffs.eliminator[
                    teamKey === 'team1' ? 'score1' : 'score2'
                  ] }}
                </strong>
              </div>
              <div class="playoff-route-note">
  <span class="route-winner">
    ✓ {{ selectedSeason.playoffs.eliminator.winner }} → SEMI-FINAL 2
  </span>
  <span class="route-loser" v-if="selectedSeason.playoffs.eliminator?.winner">
  ✕ {{
    selectedSeason.playoffs.eliminator.winner === selectedSeason.playoffs.eliminator.team1
      ? selectedSeason.playoffs.eliminator.team2
      : selectedSeason.playoffs.eliminator.team1
  }} → ELIMINATED
</span>
</div>
            </article>

          </div>

          <!-- ROUND 2: SEMI-FINAL 2 -->
          <div class="playoff-round-column playoff-round-middle">

            <article
              class="playoff-match semi-final-card"
            >
              <div class="playoff-card-heading">
                <span>SEMI-FINAL 2</span>
                <span class="playoff-format">
                  {{ selectedSeason.playoffs.semiFinals[1]?.format || 'BO3' }}
                </span>
              </div>

              <p class="playoff-date">
                {{ selectedSeason.playoffs.semiFinals[1]?.date }}
              </p>

              <div
                v-for="teamKey in ['team1', 'team2']"
                :key="teamKey"
                class="playoff-team-row"
                :class="{
                  'playoff-team-winner':
                    selectedSeason.playoffs.semiFinals[1]?.winner ===
                    selectedSeason.playoffs.semiFinals[1]?.[teamKey]
                }"
              >
                <span class="playoff-team-name">
                  {{ selectedSeason.playoffs.semiFinals[1]?.[teamKey] }}
                </span>

                <strong class="playoff-score">
                  {{ selectedSeason.playoffs.semiFinals[1]?.[
                    teamKey === 'team1' ? 'score1' : 'score2'
                  ] }}
                </strong>
              </div>
              <div class="playoff-route-note">
  <span class="route-winner">
    ✓ {{ selectedSeason.playoffs.semiFinals[1]?.winner }} → GRAND FINAL
  </span>
<span class="route-loser" v-if="selectedSeason.playoffs.semiFinals[1]?.winner">
  ✕ {{
    selectedSeason.playoffs.semiFinals[1].winner === selectedSeason.playoffs.semiFinals[1].team1
      ? selectedSeason.playoffs.semiFinals[1].team2
      : selectedSeason.playoffs.semiFinals[1].team1
  }} → ELIMINATED
</span>
</div>
            </article>

          </div>

          <!-- ROUND 3: GRAND FINAL -->
          <div class="playoff-round-column playoff-round-final">

            <article
              v-if="selectedSeason.playoffs.grandFinal"
              class="playoff-match grand-final-card"
            >
              <div class="playoff-card-heading grand-final-heading">
                <span>♛ GRAND FINAL ♛</span>
                <span class="playoff-format">
                  {{ selectedSeason.playoffs.grandFinal.format || 'BO5' }}
                </span>
              </div>

              <p class="playoff-date">
                {{ selectedSeason.playoffs.grandFinal.date }}
              </p>

              <div
                v-for="teamKey in ['team1', 'team2']"
                :key="teamKey"
                class="final-team-row"
                :class="{
                  'playoff-team-winner':
                    selectedSeason.playoffs.grandFinal.winner ===
                    selectedSeason.playoffs.grandFinal[teamKey]
                }"
              >
                <span>
                  {{ selectedSeason.playoffs.grandFinal[teamKey] }}
                </span>

                <strong>
                  {{ selectedSeason.playoffs.grandFinal[
                    teamKey === 'team1' ? 'score1' : 'score2'
                  ] }}
                </strong>
              </div>

              <div class="champion-panel">
                <span class="champion-trophy">♛</span>
                <span class="champion-label">
                  {{ selectedSeason.title.toUpperCase() }} CHAMPION
                </span>
                <strong>
                  {{ selectedSeason.playoffs.grandFinal.winner }}
                </strong>
                <span class="runner-up-label">
                  Runner-up: {{ selectedSeason.playoffs.grandFinal.runnerUp }}
                </span>
              </div>
            </article>

          </div>
        </div>

        <!-- DYNAMIC PLAYOFF FORMAT -->
        <div
          v-else-if="
            Array.isArray(selectedSeason.playoffs.rounds) &&
            selectedSeason.playoffs.rounds.length > 0
          "
          class="dynamic-playoff-bracket"
        >
          <!-- Automatically render every playoff round -->
          <div
            v-for="(round, roundIndex) in selectedSeason.playoffs.rounds"
            :key="round.name || roundIndex"
            class="playoff-round-column"
          >
            <h3 class="dynamic-round-title">
              {{ round.name || `ROUND ${roundIndex + 1}` }}
            </h3>

            <!-- Automatically render every match in this round -->
            <article
              v-for="(match, matchIndex) in (round.matches || [])"
              :key="match._id || matchIndex"
              class="playoff-match"
            >
              <div class="playoff-card-heading">
                <span>
                  {{ match.name || round.name || `Match ${matchIndex + 1}` }}
                </span>

                <span class="playoff-format">
                  {{ match.format || 'BO3' }}
                </span>
              </div>

              <p v-if="match.date" class="playoff-date">
                {{ match.date }}
              </p>

              <div
                v-for="teamKey in ['team1', 'team2']"
                :key="teamKey"
                class="playoff-team-row"
                :class="{
                  'playoff-team-winner':
                    match.winner &&
                    match.winner === match[teamKey]
                }"
              >
                <span class="playoff-team-name">
                  {{ match[teamKey] || 'TBD' }}
                </span>

                <strong class="playoff-score">
                  {{
                    match[
                      teamKey === 'team1' ? 'score1' : 'score2'
                    ] ?? '-'
                  }}
                </strong>

                <span
  v-if="
    match.winner &&
    match.winner === match[teamKey] &&
    ![4, 6].includes(Number(selectedSeason.seasonNumber))
  "
  class="playoff-win-mark"
>
  WIN
</span>
              </div>
              <div v-if="match.winner && match.name !== 'Grand Final' && round.name !== 'GRAND FINAL'" class="playoff-route-note">
                <span class="route-winner"> ✓ {{ match.winner }} → {{round.name === 'GRAND FINAL' || match.name === 'Grand Final' ? 'CHAMPION' : (match.nextMatchId || 'NEXT ROUND')}} </span>

  <span class="route-loser">
    ✕ {{
      match.winner === match.team1
        ? match.team2
        : match.team1
    }} → {{
    match.loserNextMatchId ||
    (round.name === 'TRIPLE THREAT'
      ? 'CONTINUES'
      : 'ELIMINATED')
  }}
  </span>

</div>
<div
  v-if="
    match.winner &&
    (
      round.name === 'GRAND FINAL' ||
      match.name === 'Grand Final'
    )
  "
  class="champion-panel"
>
  <span class="champion-trophy">♛</span>

  <span class="champion-label">
    {{ selectedSeason.title.toUpperCase() }} CHAMPION
  </span>

  <strong>{{ match.winner }}</strong>

  <span class="runner-up-label">
    Runner-up:
    {{
      match.winner === match.team1
        ? match.team2
        : match.team1
    }}
  </span>
</div>
            </article>
          </div>
        </div>
      </div>
      
      <!-- SEASON MATCHES PAGE -->
      <div v-if="seasonView === 'matches'" class="season-page">
        <div class="matches-header-actions">
          <button type="button" class="season-back-button" @click="backToSeasonDetails"> Back </button>
          <div class="match-search-box">
            <input type="text" v-model="matchSearchQuery" placeholder="Search team or date..." class="match-search-input"/>
          </div>
        </div>
        <h2>{{ selectedSeason ? selectedSeason.title : "Season Matches" }} — Matches</h2>

<p class="match-search-count" v-if="matchSearchQuery">
  Showing {{ filteredSeasonMatches.length }}
  of {{ selectedSeason.matches.length }} matches
</p>
        <div v-if="!selectedSeason">
          <p>Season details are not loaded.</p>
        </div>
        <div v-else-if="filteredSeasonMatches.length === 0">
  <p>
    {{ matchSearchQuery
      ? "No matching matches found."
      : "No matches added yet. Match schedules will appear here."
    }}
  </p>
</div>
        <div v-else class="season-matches-list">
          <div v-for="(match, index) in filteredSeasonMatches" :key="match._id || match.matchNumber || index" class="season-match-card">
            <h3>Match {{ match.matchNumber || index + 1 }}</h3>
            <p v-if="match.date"><strong>Date:</strong> {{ match.date }}</p>
            <!-- Seasons with their own match columns -->
            <!-- SEASON 5: MATCH RESULTS TABLE -->
<template
  v-if="Number(selectedSeason.seasonNumber) === 5 && match.results?.length"
>
  <div class="table-scroll">
    <table class="season-table">
      <thead>
        <tr>
          <th>Rank</th>
          <th>Team</th>
          <th>Kill Points (KP)</th>
        </tr>
      </thead>

      <tbody>
        <tr
          v-for="result in match.results"
          :key="result.rank + '-' + result.name"
        >
          <td>{{ result.rank }}</td>
          <td>{{ result.name }}</td>
          <td>{{ result.kp }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
            <template v-else-if="selectedSeason.matchColumns?.length && match.teams?.length && typeof match.teams[0] === 'object'">
              <p v-if="match.winner"><strong>Winner: </strong><span class="winner-text"> {{ match.winner }} </span></p>
              <div class="table-scroll">
                <table class="season-table">
                  <thead>
                    <tr>
                      <th v-for="column in selectedSeason.matchColumns" :key="column.key"> {{ column.label }} </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(team, teamIndex) in match.teams" :key="team.rank || team.teamName || teamIndex">
                      <td v-for="column in selectedSeason.matchColumns" :key="column.key"> {{ team[column.key] ?? "—" }} </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
      
            <!-- Keep the existing format for Season 1 and other legacy matches -->
            <template v-else>
              <p v-if="match.time"><strong>Time:</strong> {{ match.time }}</p>
              <p v-if="match.group"><strong>Group:</strong> {{ match.group }}</p>
              <p v-if="match.match"><strong>Teams: </strong> {{ match.match }}</p>
              <p v-else-if="match.teams"><strong>Teams: </strong> {{ match.teams }}</p>
              <p v-if="match.winner"><strong>Winner: </strong><span class="winner-text">{{ match.winner }}</span></p>
              <p v-if="match.loser"><strong>Loser: </strong><span class="loser-text">{{ match.loser }}</span></p>
              <p v-if="match.schedule"><strong>Schedule: </strong> {{ match.schedule }}</p>
            </template>
          </div>
        </div>
      </div>
    </section>

    <!-- Off-screen poster used only for JPG export -->
    <div
      v-if="downloadPosterGroups.length"
      ref="posterRef"
      class="points-export-poster"
      :class="{
        'is-single': downloadPosterGroups.length === 1,
        'is-both': downloadPosterGroups.length === 2
      }"
    >
      <div class="poster-top-accent"></div>

      <div class="poster-header">
        <img :src="posterLogo" alt="" class="poster-logo" />
        <div class="poster-title-block">
          <div class="poster-kicker">BATTLE OF SNIPERS</div>
          <div class="poster-title">SEASON 7 · POINTS TABLE</div>
          <div class="poster-subtitle">{{ downloadScopeLabel }}</div>
        </div>
        <div class="poster-stamp">
          <span>OFFICIAL</span>
          <span>LIVE STANDINGS</span>
        </div>
      </div>

      <div class="poster-groups">
        <section
          v-for="group in downloadPosterGroups"
          :key="group.name"
          class="poster-group-card"
        >
          <div class="poster-group-header">
            <span class="poster-group-badge">GROUP {{ group.name }}</span>
            <span class="poster-group-count">{{ group.teams.length }} TEAMS</span>
          </div>

          <table class="poster-table">
            <colgroup>
              <col class="poster-col-rank" />
              <col class="poster-col-team" />
              <col class="poster-col-stat" />
              <col class="poster-col-stat" />
              <col class="poster-col-stat" />
              <col class="poster-col-rp" />
              <col class="poster-col-total" />
              <col class="poster-col-status" />
            </colgroup>
            <thead>
              <tr>
                <th class="poster-col-rank">#</th>
                <th class="poster-col-team">TEAM</th>
                <th class="poster-col-stat">P</th>
                <th class="poster-col-stat">W</th>
                <th class="poster-col-stat">L</th>
                <th class="poster-col-rp">RP</th>
                <th class="poster-col-total">TP</th>
                <th class="poster-col-status">ST</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(team, index) in group.teams"
                :key="team._id || team.registrationId || index"
                :class="[
                  index === 0 ? 'poster-row-gold' : index === 1 ? 'poster-row-silver' : index === 2 ? 'poster-row-bronze' : '',
                  team.qualificationStatus === 'Q' ? 'poster-row-qualified' : team.qualificationStatus === 'E' ? 'poster-row-eliminated' : ''
                ]"
              >
                <td class="poster-col-rank">
                  <span
                    class="poster-rank-chip"
                    :class="index === 0 ? 'rank-1' : index === 1 ? 'rank-2' : index === 2 ? 'rank-3' : ''"
                  >{{ index + 1 }}</span>
                </td>
                <td class="poster-col-team">
                  <div class="poster-team-cell">
                    <img
                      v-if="team.teamLogo"
                      :src="team.teamLogo"
                      alt=""
                      crossorigin="anonymous"
                      class="poster-team-logo"
                    />
                    <span v-else class="poster-no-logo">—</span>
                    <span class="poster-team-name">{{ team.teamName }}</span>
                  </div>
                </td>
                <td class="poster-col-stat">{{ getPosterPlayed(team) }}</td>
                <td class="poster-col-stat">{{ team.won || 0 }}</td>
                <td class="poster-col-stat">{{ team.lost || 0 }}</td>
                <td class="poster-col-rp">{{ team.roundsPoints || 0 }}</td>
                <td class="poster-col-total">
                  <span class="poster-total-pill">{{ team.totalPoints || 0 }}</span>
                </td>
                <td class="poster-col-status">
                  <span v-if="team.qualificationStatus === 'Q'" class="poster-status poster-status-q">Q</span>
                  <span v-else-if="team.qualificationStatus === 'E'" class="poster-status poster-status-e">E</span>
                  <span v-else-if="team.rankChange > 0" class="poster-status poster-status-up">↑ {{ team.rankChange }}</span>
                  <span v-else-if="team.rankChange < 0" class="poster-status poster-status-down">↓ {{ -team.rankChange }}</span>
                  <span v-else class="poster-status poster-status-none">—</span>
                </td>
              </tr>
              <tr v-if="isQualificationCut(group, index)" class="poster-cut-row">
                <td colspan="8">
                  <span>QUALIFICATION CUT-OFF · TOP {{ index + 1 }} ADVANCE</span>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="poster-qual-note">
            <span class="poster-qual-dot"></span> Q = Qualified
            <span class="poster-elim-dot"></span> E = Eliminated
          </div>
        </section>
      </div>

      <div class="poster-footer">
        <span>BATTLE OF SNIPERS · OFFICIAL TOURNAMENT STANDINGS</span>
        <span>{{ posterGeneratedAt }}</span>
      </div>
    </div>

    <!-- Off-screen eliminators poster used only for JPG export -->
    <div
      v-if="playoffPosterMode"
      ref="playoffPosterRef"
      class="playoff-export-poster"
      :class="{ 'is-single': playoffPosterMode !== 'all' }"
    >
      <div class="poster-top-accent"></div>

      <header class="playoff-poster-header">
        <div class="playoff-poster-brand">
          <div class="playoff-poster-logo-frame">
            <img
              :src="posterLogo"
              alt=""
              class="poster-logo playoff-poster-logo"
            />
          </div>

          <div class="poster-title-block">
            <div class="poster-kicker">BATTLE OF SNIPERS</div>
            <div class="poster-title">
              SEASON 7 <span class="playoff-title-accent">PLAYOFFS</span>
            </div>
            <div class="poster-subtitle">{{ playoffPosterSubtitle }}</div>
          </div>
        </div>

        <div class="playoff-poster-stamp">
          <span class="playoff-stamp-label">OFFICIAL</span>
          <span class="playoff-stamp-line"></span>
          <span class="playoff-stamp-title">{{ playoffPosterTitle }}</span>
          <span class="playoff-stamp-sub">
            BEST OF {{ playoffPosterBestOf }} ·
            {{ playoffPosterMatches.length }}
            {{ playoffPosterMatches.length === 1 ? "MATCH" : "MATCHES" }}
          </span>
        </div>
      </header>

      <div class="playoff-poster-ribbon">
        <span class="playoff-ribbon-main">
          <i></i>
          {{ playoffPosterTitle }}
          <i></i>
        </span>
        <span class="playoff-ribbon-side">
          {{ playoffPosterAdvance }}
        </span>
      </div>

      <div
        class="playoff-poster-grid"
        :class="{ 'is-single': playoffPosterMode !== 'all' }"
      >
        <article
          v-for="match in playoffPosterMatches"
          :key="match.match"
          class="playoff-poster-match"
        >
          <div class="playoff-poster-card-head">
            <span class="playoff-poster-match-no">{{ match.match }}</span>
            <span class="playoff-poster-match-label">
              {{ playoffPosterMatchLabel(match) }}
            </span>
            <span class="playoff-poster-bo">BO{{ playoffPosterBestOf }}</span>
          </div>

          <div class="playoff-poster-team-row">
            <span
              v-if="playoffPosterStage === 'eliminators'"
              class="playoff-poster-seed"
            >
              A{{ playoffSeedLabel(match.match, "A") }}
            </span>

            <span class="playoff-poster-logo-wrap">
              <span class="playoff-poster-initials">
                {{ playoffTeamInitials(match.team1) }}
              </span>
              <img
                v-if="match.team1Logo"
                :src="match.team1Logo"
                alt=""
                crossorigin="anonymous"
                class="playoff-poster-logo"
                @error="hidePosterLogo"
              />
            </span>

            <span class="playoff-poster-name">{{ match.team1 }}</span>
          </div>

          <div class="playoff-poster-vs-row">
            <span class="playoff-vs-line"></span>
            <span class="playoff-poster-vs">VS</span>
            <span class="playoff-vs-line"></span>
          </div>

          <div class="playoff-poster-team-row is-away">
            <span
              v-if="playoffPosterStage === 'eliminators'"
              class="playoff-poster-seed seed-b"
            >
              B{{ playoffSeedLabel(match.match, "B") }}
            </span>

            <span class="playoff-poster-logo-wrap">
              <span class="playoff-poster-initials">
                {{ playoffTeamInitials(match.team2) }}
              </span>
              <img
                v-if="match.team2Logo"
                :src="match.team2Logo"
                alt=""
                crossorigin="anonymous"
                class="playoff-poster-logo"
                @error="hidePosterLogo"
              />
            </span>

            <span class="playoff-poster-name">{{ match.team2 }}</span>
          </div>

          <div class="playoff-poster-card-footer">
            <span
              v-if="match.schedule"
              class="playoff-poster-when"
            >
              🗓 {{ formatPlayoffTime(match.schedule.matchDate) }}
            </span>
            <span v-else class="playoff-poster-when is-tbd">
              Schedule to be announced
            </span>

            <span v-if="match.schedule && (match.schedule.maps?.length || match.schedule.map)" class="playoff-poster-map"> 
              🗺 {{match.schedule.maps?.length ? match.schedule.maps.join(" → ") : match.schedule.map}}
            </span>
            <span v-else class="playoff-poster-map is-tbd">
              Map TBD
            </span>

            <span
              v-if="match.schedule && match.schedule.assignedTo"
              class="playoff-poster-host"
            >
              👤 {{ match.schedule.assignedTo }}
            </span>
            <span v-else class="playoff-poster-host is-tbd">
              Coordinator TBD
            </span>
          </div>
        </article>
      </div>

      <footer class="poster-footer playoff-poster-footer">
        <div class="playoff-footer-brand">
          <img :src="posterLogo" alt="" />
          <span>BATTLE OF SNIPERS</span>
        </div>
        <span class="playoff-footer-center">
          OFFICIAL PLAYOFF SCHEDULE · SEASON 7
        </span>
        <span class="playoff-footer-date">{{ posterGeneratedAt }}</span>
      </footer>
    </div>
  </div>
</template>

<script>
import posterLogo from "./images/img1.png";

const API_BASE_URL =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)
    ? "https://battle-of-snipers.onrender.com"
    : "https://battle-of-snipers.onrender.com";

const PLAYOFF_DOWNLOAD_STAGES = [
  {
    stage: "eliminators",
    label: "Eliminators",
    singular: "Eliminator",
    title: "ELIMINATOR ROUND",
    bestOf: 1,
    advance: "WINNER ADVANCES TO SEMI FINALS"
  },
  {
    stage: "semiFinals",
    label: "Semi Finals",
    singular: "Semi Final",
    title: "SEMI FINALS",
    bestOf: 3,
    advance: "WINNER ADVANCES TO FINALS"
  },
  {
    stage: "finals",
    label: "Finals",
    singular: "Final",
    title: "FINALS",
    bestOf: 5,
    advance: "WINNER ADVANCES TO GRAND FINAL"
  },
  {
    stage: "grandFinal",
    label: "Grand Final",
    singular: "Grand Final",
    title: "GRAND FINAL",
    bestOf: 7,
    advance: "WINNER CROWNED CHAMPION"
  }
];
export default {
  name: "LiveStandings",

  data() {
    return {
      ffUid: "",
      rememberUid: false,
      verified: false,
      loading: false,
      message: "",
      verifiedUid: "",
      playerName: "",
      teamName: "",
      playerGroup: null,
      groups: {
        A: [],
        B: []
      },
      groupsLoading: false,
      groupsError: "",
      pointsGroups: {
        A: [],
        B: []
      },
      pointsLoading: false,
      pointsError: "",
      pointsInterval: null,
      downloadMenuOpen: false,
      downloadPreparing: false,
      downloadPosterGroups: [],
      downloadScopeLabel: "",
      downloadError: "",
      posterLogo,
      scheduledMatches: [],
      scheduledMatchesLoading: false,
      scheduledMatchesError: "",
      playerElimination: null,
      activeMatchTab: "upcoming",
      seasons: [],
      seasonsLoading: false,
      seasonsError: "",
      selectedSeason: null,
      selectedSeasonNumber: null,
      seasonDetailsLoading: false,
      seasonDetailsError: "",
      seasonView: "dashboard",
      playoffReturnView: "details",
      matchSearchQuery: "",

season7Playoffs: {
  unlocked: false,
  groups: { A: [], B: [] },
  schedules: [],
  eliminators: [],
  semiFinals: [],
  finals: [],
  grandFinal: null
},
season7PlayoffsLoading: false,
season7PlayoffsError: "",
playoffDownloadMenuOpen: false,
playoffDownloadStage: "",
playoffDownloadPreparing: false,
playoffDownloadError: "",
playoffPosterStage: "",
playoffPosterMode: "",
playoffPosterMatches: []
    };
  },

  mounted() {
  try {
    const savedUid = localStorage.getItem("bos_remembered_ff_uid");

    if (savedUid) {
      this.ffUid = savedUid;
      this.rememberUid = true;
    }
  } catch (error) {
    console.error("Unable to load remembered UID:", error);
  }

  document.addEventListener("click", this.handleDocumentClick);
  document.addEventListener("keydown", this.handleEscapeKey);
},

  beforeUnmount() {
    if (this.pointsInterval) {
      clearInterval(this.pointsInterval);
    }

    document.removeEventListener("click", this.handleDocumentClick);
    document.removeEventListener("keydown", this.handleEscapeKey);
  },

  computed: {
  filteredSeasonMatches() {
    if (!this.selectedSeason?.matches) {
      return [];
    }

    const query = this.matchSearchQuery
      .trim()
      .toLowerCase();

    if (!query) {
      return this.selectedSeason.matches;
    }

    return this.selectedSeason.matches.filter(
      (match, index) => {

        // Match number
        const matchNumber = String(
          match.matchNumber || index + 1
        );

        // Match date
        const matchDate = String(
          match.date || ""
        );

        // Legacy team names
        let teamNames = "";

        if (typeof match.match === "string") {
          teamNames += " " + match.match;
        }

        if (typeof match.teams === "string") {
          teamNames += " " + match.teams;
        }

        // Object-based team data
        if (Array.isArray(match.teams)) {
          teamNames += " " + match.teams
            .map(team =>
              typeof team === "string"
                ? team
                : team.teamName || team.name || ""
            )
            .join(" ");
        }

        // Season 5 results
        if (Array.isArray(match.results)) {
          teamNames += " " + match.results
            .map(result => result.name || "")
            .join(" ");
        }

        const searchableText = [
          matchNumber,
          matchDate,
          teamNames,
          match.winner || "",
          match.loser || "",
          match.group || ""
        ]
          .join(" ")
          .toLowerCase();

        return searchableText.includes(query);
      }
    );
  },
  filteredScheduledMatches() {
  const now = Date.now();

  if (this.activeMatchTab === "upcoming") {
    return this.scheduledMatches.filter(
      match => new Date(match.matchDate).getTime() >= now
    );
  }

  return this.scheduledMatches.filter(
    match => new Date(match.matchDate).getTime() < now
  );
  },

  downloadOptions() {
    const countA = this.pointsGroups.A?.length || 0;
    const countB = this.pointsGroups.B?.length || 0;
    const total = countA + countB;

    return [
      {
        scope: "A",
        label: "Group A",
        subtitle: countA ? `${countA} teams` : "No teams yet",
        disabled: countA === 0 || this.downloadPreparing
      },
      {
        scope: "B",
        label: "Group B",
        subtitle: countB ? `${countB} teams` : "No teams yet",
        disabled: countB === 0 || this.downloadPreparing
      },
      {
        scope: "both",
        label: "Both Groups",
        subtitle: total ? `${total} teams · full table` : "No teams yet",
        disabled: total === 0 || this.downloadPreparing
      }
    ];
  },

  downloadDisabled() {
    const total =
      (this.pointsGroups.A?.length || 0) +
      (this.pointsGroups.B?.length || 0);

    return this.downloadPreparing || total === 0;
  },

  playoffDownloadStages() {
    return PLAYOFF_DOWNLOAD_STAGES.map(info => {
      const matches = this.getPlayoffStageMatches(info.stage);

      return {
        ...info,
        matches,
        subtitle: matches.length
          ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}`
          : "Not available yet",
        disabled: matches.length === 0 || this.playoffDownloadPreparing
      };
    });
  },

  playoffDownloadStageInfo() {
    return (
      PLAYOFF_DOWNLOAD_STAGES.find(
        info => info.stage === this.playoffDownloadStage
      ) || null
    );
  },

  playoffDownloadHasMatches() {
    return this.playoffDownloadStages.some(stage => stage.matches.length);
  },

  playoffDownloadMatchOptions() {
    const info = this.playoffDownloadStageInfo;
    if (!info) return [];

    const matches = this.getPlayoffStageMatches(info.stage);
    const options = [];

    if (matches.length > 1) {
      options.push({
        match: "all",
        label: "All Matches",
        subtitle: `${matches.length} ${info.label.toLowerCase()} matches · one image`,
        disabled: this.playoffDownloadPreparing
      });
    }

    matches.forEach(match => {
      options.push({
        match: match.match,
        label: this.getPlayoffMatchOptionLabel(info.stage, match.match),
        subtitle: `${match.team1} vs ${match.team2}`,
        disabled: this.playoffDownloadPreparing
      });
    });

    return options;
  },

  playoffPosterStageInfo() {
    return (
      PLAYOFF_DOWNLOAD_STAGES.find(
        info => info.stage === this.playoffPosterStage
      ) || PLAYOFF_DOWNLOAD_STAGES[0]
    );
  },

  playoffPosterTitle() {
    return this.playoffPosterStageInfo.title;
  },

  playoffPosterBestOf() {
    return this.playoffPosterStageInfo.bestOf;
  },

  playoffPosterAdvance() {
    return this.playoffPosterStageInfo.advance;
  },

  playoffPosterSubtitle() {
    const info = this.playoffPosterStageInfo;

    if (this.playoffPosterMode === "all") {
      return `ALL ${info.title} MATCHUPS`;
    }

    if (info.stage === "grandFinal") {
      return info.title;
    }

    const number = String(this.playoffPosterMode || "").replace(/\D/g, "");

    return `${info.singular.toUpperCase()} ${number || 1}`;
  },

  posterGeneratedAt() {
    return new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }
  },

  methods: {

    toggleDownloadMenu() {
      this.downloadMenuOpen = !this.downloadMenuOpen;
    },

    closeDownloadMenu() {
      this.downloadMenuOpen = false;
    },

    togglePlayoffDownloadMenu() {
      if (!this.playoffDownloadMenuOpen) {
        this.playoffDownloadStage = "";
      }

      this.playoffDownloadMenuOpen = !this.playoffDownloadMenuOpen;
    },

    openPlayoffDownloadStage(stage) {
      this.playoffDownloadStage = stage;
    },

    backToPlayoffDownloadStages() {
      this.playoffDownloadStage = "";
    },

    handleDocumentClick(event) {
      if (this.downloadMenuOpen) {
        const wrapper = this.$refs.downloadWrapper;
        if (wrapper && !wrapper.contains(event.target)) {
          this.downloadMenuOpen = false;
        }
      }

      if (this.playoffDownloadMenuOpen) {
        const wrapper = this.$refs.playoffDownloadWrapper;
        if (wrapper && !wrapper.contains(event.target)) {
          this.playoffDownloadMenuOpen = false;
          this.playoffDownloadStage = "";
        }
      }
    },

    handleEscapeKey(event) {
      if (event.key !== "Escape") return;

      if (this.downloadMenuOpen) {
        this.downloadMenuOpen = false;
      }

      if (this.playoffDownloadMenuOpen) {
        this.playoffDownloadMenuOpen = false;
        this.playoffDownloadStage = "";
      }
    },

    getPlayoffStageMatches(stage) {
      if (stage === "grandFinal") {
        return this.season7Playoffs.grandFinal
          ? [this.season7Playoffs.grandFinal]
          : [];
      }

      return this.season7Playoffs[stage] || [];
    },

    getPlayoffMatchOptionLabel(stage, matchId) {
      const info = PLAYOFF_DOWNLOAD_STAGES.find(
        item => item.stage === stage
      );

      if (!info) return String(matchId || "");
      if (stage === "grandFinal") return "Grand Final";

      const number = String(matchId || "").replace(/\D/g, "");

      return `${info.singular} ${number || 1}`;
    },

    playoffPosterMatchLabel(match) {
      const info = this.playoffPosterStageInfo;

      if (info.stage === "grandFinal") return "GRAND FINAL";

      const number = String(match?.match || "").replace(/\D/g, "");

      return `${info.singular.toUpperCase()} ${number || 1}`;
    },

    playoffMatchNumber(matchId) {
      const parsed = parseInt(String(matchId || "").replace(/\D/g, ""), 10);
      return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
    },

    playoffSeedLabel(matchId, side) {
      const number = this.playoffMatchNumber(matchId);

      return side === "A" ? number : 9 - number;
    },

    playoffTeamInitials(name) {
      if (!name) return "?";

      return String(name)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join("");
    },

    hidePosterLogo(event) {
      if (event && event.target) {
        event.target.style.display = "none";
      }
    },

    formatPlayoffTime(value) {
      if (!value) return "";

      return new Date(value).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    },

    getPosterPlayed(team) {
      return (team.won || 0) + (team.lost || 0);
    },

    isQualificationCut(group, index) {
      const current = group.teams[index];
      const next = group.teams[index + 1];

      return (
        current?.qualificationStatus === "Q" &&
        Boolean(next) &&
        next.qualificationStatus !== "Q"
      );
    },

    getDownloadScopeLabel(scope) {
      if (scope === "A") return "GROUP A · LIVE POINTS TABLE";
      if (scope === "B") return "GROUP B · LIVE POINTS TABLE";
      return "GROUPS A & B · LIVE POINTS TABLE";
    },

    buildPosterGroups(scope) {
      const groups = [];

      if (scope === "A" || scope === "both") {
        groups.push({ name: "A", teams: this.pointsGroups.A || [] });
      }
      if (scope === "B" || scope === "both") {
        groups.push({ name: "B", teams: this.pointsGroups.B || [] });
      }

      return groups;
    },

    async selectDownloadScope(scope) {
      if (this.downloadPreparing) return;

      const groups = this.buildPosterGroups(scope);
      if (!groups.length || groups.every(group => !group.teams.length)) {
        return;
      }

      this.downloadMenuOpen = false;
      this.downloadError = "";
      this.downloadPreparing = true;
      this.downloadScopeLabel = this.getDownloadScopeLabel(scope);
      this.downloadPosterGroups = groups;

      try {
        await this.$nextTick();
        await this.waitForPosterImages();
        const canvas = await this.capturePoster();
        await this.triggerJpgDownload(canvas, scope);
      } catch (error) {
        console.error("Points table download failed:", error);
        this.downloadError = "Could not create the image. Please try again.";
      } finally {
        this.downloadPreparing = false;
        this.downloadPosterGroups = [];
      }
    },

    async selectPlayoffDownload(stage, match) {
      if (this.playoffDownloadPreparing) return;

      const info = PLAYOFF_DOWNLOAD_STAGES.find(
        item => item.stage === stage
      );

      if (!info) return;

      const stageMatches = this.getPlayoffStageMatches(stage);
      const matches =
        match === "all"
          ? stageMatches
          : stageMatches.filter(item => item.match === match);

      if (!matches.length) return;

      this.playoffDownloadMenuOpen = false;
      this.playoffDownloadStage = "";
      this.playoffDownloadError = "";
      this.playoffDownloadPreparing = true;
      this.playoffPosterStage = stage;
      this.playoffPosterMode = match;
      this.playoffPosterMatches = matches;

      try {
        await this.$nextTick();
        await this.waitForPosterImages("playoffPosterRef");
        await this.inlinePosterImages(this.$refs.playoffPosterRef);
        const canvas = await this.capturePlayoffPoster();
        await this.triggerPlayoffDownload(canvas, stage, match);
      } catch (error) {
        console.error("Playoff download failed:", error);
        this.playoffDownloadError =
          "Could not create the image. Please try again.";
      } finally {
        this.playoffDownloadPreparing = false;
        this.playoffPosterStage = "";
        this.playoffPosterMode = "";
        this.playoffPosterMatches = [];
      }
    },

    async inlinePosterImages(poster) {
      if (!poster) return;

      const images = Array.from(poster.querySelectorAll("img"));

      await Promise.all(
        images.map(async image => {
          const source = image.currentSrc || image.src;

          if (!source || source.startsWith("data:")) return;

          try {
            const response = await fetch(source, {
              mode: "cors",
              credentials: "omit",
              cache: "force-cache"
            });

            if (!response.ok) return;

            const blob = await response.blob();

            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });

            if (!dataUrl) return;

            await new Promise(resolve => {
              image.onload = resolve;
              image.onerror = resolve;
              image.src = dataUrl;
            });
          } catch (error) {
            // Keep the existing image source if it cannot be inlined.
          }
        })
      );
    },

    async waitForPosterImages(refName = "posterRef") {
      const poster = this.$refs[refName];
      if (!poster) return;

      const images = Array.from(poster.querySelectorAll("img"));
      const imagePromises = images.map(img => {
        if (img.complete && img.naturalWidth > 0) {
          return Promise.resolve();
        }

        return new Promise(resolve => {
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        });
      });

      const timeout = new Promise(resolve => setTimeout(resolve, 8000));
      await Promise.race([Promise.all(imagePromises), timeout]);

      await new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    },

    async capturePoster() {
      const poster = this.$refs.posterRef;
      if (!poster) {
        throw new Error("Poster element is not ready.");
      }

      return this.captureElement(poster);
    },

    async capturePlayoffPoster() {
      const poster = this.$refs.playoffPosterRef;
      if (!poster) {
        throw new Error("Eliminators poster element is not ready.");
      }

      return this.captureElement(poster);
    },

    async captureElement(element) {
      const { default: html2canvas } = await import("html2canvas");
      const captureWidth = element.offsetWidth;
      const captureHeight = element.offsetHeight;

      return html2canvas(element, {
        backgroundColor: "#08080c",
        scale: 2,
        useCORS: true,
        allowTaint: false,
        logging: false,
        windowWidth: Math.max(captureWidth + 120, window.innerWidth),
        windowHeight: Math.max(captureHeight + 120, window.innerHeight),
        width: captureWidth,
        height: captureHeight,
        scrollX: 0,
        scrollY: 0,
        imageTimeout: 10000
      });
    },

    getDownloadFilename(scope) {
      const date = new Date().toISOString().slice(0, 10);
      const suffix =
        scope === "A" ? "Group-A" : scope === "B" ? "Group-B" : "Both-Groups";

      return `Battle-of-Snipers-Season7-${suffix}-Points-${date}.jpg`;
    },

    async triggerJpgDownload(canvas, scope) {
      const blob = await new Promise(resolve => {
        canvas.toBlob(resolve, "image/jpeg", 0.95);
      });

      if (!blob) {
        throw new Error("Could not convert the poster to JPG.");
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = this.getDownloadFilename(scope);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    async triggerPlayoffDownload(canvas, stage, match) {
      const blob = await new Promise(resolve => {
        canvas.toBlob(resolve, "image/jpeg", 0.95);
      });

      if (!blob) {
        throw new Error("Could not convert the poster to JPG.");
      }

      const info = PLAYOFF_DOWNLOAD_STAGES.find(
        item => item.stage === stage
      );

      const stageLabel = info ? info.label.replace(/\s+/g, "-") : "Playoffs";
      const date = new Date().toISOString().slice(0, 10);
      const suffix =
        match === "all"
          ? `All-${stageLabel}`
          : stage === "grandFinal"
            ? stageLabel
            : `${(info?.singular || "Match").replace(/\s+/g, "-")}-${
                String(match).replace(/\D/g, "") || 1
              }`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Battle-of-Snipers-Season7-${suffix}-${date}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    getSeasonColumns(season) {
      if (season?.standingsColumns?.length) {
        return season.standingsColumns;
      }
      
      // Fallback for existing seasons such as Season 1
      return [
        { key: "matches", label: "Matches" },
        { key: "wins", label: "Wins" },
        { key: "losses", label: "Loss" },
        { key: "points", label: "Points" },
        { key: "damage", label: "Damage" }
      ];
    },

    getSeasonGroups(season) {
  return ["A", "B"].map(group => ({
    name: group,
    teams: (season?.standings || []).filter(
      team => team.group === group
    )
  }));
},

// NEW FUNCTION: Check whether this season has playoffs
    hasPlayoffs(season) {
      if (!season || !season.playoffs) {
        return false;
      }

      const playoffs = season.playoffs;

      // Future dynamic playoff format
      if (Array.isArray(playoffs.rounds)) {
        return playoffs.rounds.some(
          round =>
            Array.isArray(round.matches) &&
            round.matches.length > 0
        );
      }

      // Existing playoff formats
      return (
        (Array.isArray(playoffs.semiFinals) &&
          playoffs.semiFinals.length > 0) ||
        Boolean(playoffs.eliminator) ||
        Boolean(playoffs.grandFinal)
      );
    },

    getSeasonStat(team, key) {
      const value = team?.stats?.[key] !== undefined ? team.stats[key] : team?.[key];
      if (value === undefined || value === null || value === "") {
        return "—"; 
      }
      
      if (key === "damage") {
        return Number(value).toLocaleString("en-IN");
      }
      return value;
    },

    async loadGroups() {
      this.groupsLoading = true;
      this.groupsError = "";
      
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/standings/teams`,
          {
            cache: "no-store"
          }
        );
       
        const result = await response.json();
        if (!response.ok) {
          throw new Error(
            result.message || "Could not load teams."
          );
        }
        
        this.groups = {
          A: result.groups?.A || [],
          B: result.groups?.B || []
        };
      } catch (error) {
        this.groupsError = error.message || "Unable to load teams.";
      } finally {
        this.groupsLoading = false;
      }
    },
    
    async loadPointsTable() {
      this.pointsLoading = true;
      this.pointsError = "";
      
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/standings/points`,
          { cache: "no-store" }
        );
        
        const result = await response.json();
        if (!response.ok) {
          throw new Error(
            result.message || "Could not load points table."
          );
        }

        this.pointsGroups = {
          A: result.groups?.A || [],
          B: result.groups?.B || []
        };
      } catch (error) {
        this.pointsError =
        error.message || "Unable to load points table.";
      } finally {
        this.pointsLoading = false;
      }
    },
    
    getMatchDayLabel(matchDate) {
  if (!matchDate) return "Date not available";

  const matchDay = new Date(matchDate);

  if (Number.isNaN(matchDay.getTime())) {
    return "Date not available";
  }

  const today = new Date();

  const todayUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const matchUtc = Date.UTC(
    matchDay.getFullYear(),
    matchDay.getMonth(),
    matchDay.getDate()
  );

  const daysAway = Math.round(
    (matchUtc - todayUtc) / 86400000
  );

  if (daysAway < 0) return "Past match";
  if (daysAway === 0) return "Today";
  if (daysAway === 1) return "Tomorrow";

  return `${daysAway} days later`;
},

    async loadScheduledMatches() {
      this.scheduledMatchesLoading = true;
      this.scheduledMatchesError = "";
      this.playerElimination = null;
      
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/scheduled-matches/for-player`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              ffUid: this.verifiedUid
            }),
            cache: "no-store"
          }
        );
        
        const result = await response.json();
        if (!response.ok) {
          throw new Error(
            result.message || "Could not load scheduled matches."
          );
        }        
        
const matches = [
  ...(result.scheduledMatches || []),
  ...(result.playoffMatches || [])
];

this.scheduledMatches = matches.sort((a, b) => {
  const dateA = new Date(a.matchDate).getTime();
  const dateB = new Date(b.matchDate).getTime();

  const now = Date.now();

  const aIsPast = dateA < now;
  const bIsPast = dateB < now;

  // Upcoming matches first
  if (!aIsPast && bIsPast) return -1;
  if (aIsPast && !bIsPast) return 1;

  // Upcoming: nearest match first
  if (!aIsPast && !bIsPast) {
    return dateA - dateB;
  }

  // Past: most recent match first
  return dateB - dateA;
});

this.playerElimination = result.elimination || null;

      } catch (error) {
        this.scheduledMatchesError = error.message || "Unable to load scheduled matches.";
      } finally {
        this.scheduledMatchesLoading = false;
      }
    },
    
    async loadSeasons() {
      this.seasonsLoading = true;
      this.seasonsError = "";
      
      try {
        const response = await fetch(`${API_BASE_URL}/api/seasons`, {
          cache: "no-store"
        });
        
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Could not load seasons.");
        }
        this.seasons = result.seasons || [];
      } catch (error) {
        this.seasonsError = error.message || "Unable to load seasons.";
      } finally {
        this.seasonsLoading = false;
      }
    },
    
    async openSeason(seasonNumber) {
      this.selectedSeasonNumber = seasonNumber;
      this.seasonView = "details";
      this.selectedSeason = null;
      this.seasonDetailsLoading = true;
      this.seasonDetailsError = "";

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/seasons/${seasonNumber}`,
          { cache: "no-store" }
        );
        
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.message || "Could not load season.");
        }
        this.selectedSeason = result.season;
      } catch (error) {
        this.seasonDetailsError = error.message || "Unable to load season details.";
      } finally {
        this.seasonDetailsLoading = false;
      }
    },
    
    openSeasonsPage() {
      this.selectedSeason = null;
      this.selectedSeasonNumber = null;
      this.seasonView = "seasons";

      if (this.seasons.length === 0) {
        this.loadSeasons();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },

async loadSeason7Playoffs(silent = false) {
  if (!silent) {
    this.season7PlayoffsLoading = true;
    this.season7PlayoffsError = "";
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/season7/playoffs`,
      { cache: "no-store" }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || "Could not load Season 7 playoffs."
      );
    }

    this.season7Playoffs = result;
    this.season7PlayoffsError = "";

  } catch (error) {
    // Background refresh should not disturb existing content.
    if (!silent) {
      this.season7PlayoffsError =
        error.message || "Unable to load playoffs.";
    }
  } finally {
    if (!silent) {
      this.season7PlayoffsLoading = false;
    }
  }
},

async openSeason7Playoffs() {
  this.seasonView = "season7-playoffs";
  await this.loadSeason7Playoffs();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
},

    backToDashboard() {
      this.seasonView = "dashboard";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    
    backToSeasons() {
      this.selectedSeason = null;
      this.selectedSeasonNumber = null;
      this.seasonView = "seasons";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    
    openSeasonMatches() {
      this.seasonView = "matches";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    
    backToSeasonDetails() {
      this.seasonView = "details";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },

    openSeasonPlayoffs() {
  if (!this.selectedSeason?.playoffs) {
    return;
  }

  this.playoffReturnView = this.seasonView;
  this.seasonView = "playoffs";
  window.scrollTo({ top: 0, behavior: "smooth" });
},

backFromPlayoffs() {
  this.seasonView = this.playoffReturnView || "details";
  window.scrollTo({ top: 0, behavior: "smooth" });
},

    handleRememberChange() {
  if (!this.rememberUid) {
    try {
      localStorage.removeItem("bos_remembered_ff_uid");
    } catch (error) {
      console.error("Unable to remove remembered UID:", error);
    }
  }
},

    async verifyUid() {
      if (this.loading) return;

      this.loading = true;
      this.message = "";
      this.verified = false;

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/verify-ff-uid`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              ffUid: this.ffUid.trim()
            })
          }
        );

        const result = await response.json();

        if (!response.ok || !result.verified) {
          throw new Error(
            result.message || "FF UID verification failed."
          );
        }

        this.verifiedUid = result.ffUid;
this.playerName = result.ffName;
this.teamName = result.teamName;
this.playerGroup = result.group || null;
this.verified = true;

// Remember UID only when checkbox is selected
try {
  if (this.rememberUid) {
    localStorage.setItem(
      "bos_remembered_ff_uid",
      result.ffUid || this.ffUid.trim()
    );
  } else {
    localStorage.removeItem("bos_remembered_ff_uid");
  }
} catch (error) {
  console.error("Unable to save remembered UID:", error);
}

        this.loadPointsTable();
        this.loadScheduledMatches();
        this.loadSeasons();
        
        if (this.pointsInterval) {
          clearInterval(this.pointsInterval);
        }
        
        this.pointsInterval = setInterval(() => {
  if (this.verified) {
    this.loadPointsTable();

    if (this.seasonView === "season7-playoffs") {
      this.loadSeason7Playoffs(true);
    }
  }
}, 5000);
      } catch (error) {
        this.message = error.message || "Unable to verify UID. Try again.";
      } finally {
        this.loading = false;
      }
    },
    
    goBack() {
      this.resetVerification();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },

    resetVerification() {
      this.ffUid = this.rememberUid ? localStorage.getItem("bos_remembered_ff_uid") || "" : "";
      this.verified = false;
      this.message = "";
      this.verifiedUid = "";
      this.playerName = "";
      this.teamName = "";
      this.playerGroup = null;
      this.downloadMenuOpen = false;
      this.downloadError = "";
      this.downloadPosterGroups = [];
      this.playoffDownloadMenuOpen = false;
      this.playoffDownloadStage = "";
      this.playoffDownloadError = "";
      this.playoffPosterStage = "";
      this.playoffPosterMode = "";
      this.playoffPosterMatches = [];
      this.scheduledMatches = [];
      this.scheduledMatchesLoading = false;
      this.scheduledMatchesError = "";
      this.playerElimination = null;
      if (this.pointsInterval) {
        clearInterval(this.pointsInterval);
        this.pointsInterval = null;
      }
    }
  }
};
</script>

<style scoped>
.standings-page {
  min-height: 100vh;
  min-height: 100dvh;
  padding: 40px 20px;
  background: #0b0b0f;
  color: #fff;
  font-family: Arial, sans-serif;
  text-align: center;
}

.standings-page header h1 {
  color: #ffb000;
  overflow-wrap: anywhere;
}

.standings-page header h2 {
  margin-bottom: 8px;
}

.standings-page header p {
  color: #ccc;
  letter-spacing: 1px;
}

.standings-card {
  width: 100%;
  max-width: 700px;
  margin: 40px auto;
  padding: 30px 20px;
  background: #17171e;
  border: 1px solid #38333a;
  border-radius: 14px;
}

.standings-card input {
  display: block;
  width: 100%;
  max-width: 420px;
  margin: 22px auto 12px;
  padding: 14px;
  border: 1px solid #383844;
  border-radius: 9px;
  background: #0e0e13;
  color: #fff;
  font-size: 16px;
  outline: none;
}

.standings-card input:focus {
  border-color: #ffb000;
}

.remember-uid {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: 100%;
  max-width: 420px;
  margin: 8px auto 14px;
  color: #ffffff;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.remember-uid input {
  display: inline-block;
  width: 16px;
  height: 16px;
  max-width: none;
  margin: 0;
  padding: 0;
  accent-color: #ffb000;
  cursor: pointer;
}

.remember-uid span {
  color: #ffffff;
}

.standings-card button {
  width: 100%;
  max-width: 420px;
  padding: 14px;
  border: none;
  border-radius: 9px;
  background: #ffb000;
  color: #111;
  font-weight: 800;
  cursor: pointer;
}

.standings-card button:disabled {
  opacity: 0.65;
  cursor: wait;
}

.error-message {
  margin-top: 18px;
  color: #ff7777;
}

.player-details {
  margin: 24px auto;
  padding: 16px;
  background: #0e0e13;
  border-radius: 10px;
  text-align: left;
  overflow-wrap: anywhere;
}

.results-placeholder {
  margin-top: 25px;
  padding: 20px;
  background: #0e0e13;
  border-radius: 10px;
}

.groups-container {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 20px;
  text-align: left;
}

.group-card {
  min-width: 0;
  padding: 16px;
  background: #17171e;
  border: 1px solid #383844;
  border-radius: 10px;
  overflow-wrap: anywhere;
}

.group-card h4 {
  margin-top: 0;
  color: #ffb000;
  text-align: center;
}

.team-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 0;
  border-bottom: 1px solid #383844;
}

.team-number {
  color: #ffb000;
  flex-shrink: 0;
}

.team-logo {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 50%;
  flex-shrink: 0;
}

@media (max-width: 600px) {
  .groups-container {
    grid-template-columns: 1fr;
  }
}

.points-section {
  margin-top: 25px;
  padding: 20px;
  background: #0e0e13;
  border-radius: 10px;
  text-align: left;
}

.points-toolbar h3,
.points-group h4 {
  color: #ffb000;
  text-align: center;
}

.points-group {
  margin-top: 24px;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.table-scroll table {
  width: 100%;
  min-width: 620px;
  border-collapse: collapse;
  font-size: 13px;
}

.table-scroll th,
.table-scroll td {
  padding: 12px 9px;
  border-bottom: 1px solid #383844;
  text-align: center;
  white-space: nowrap;
}

.table-scroll th {
  color: #ffb000;
  background: #17171e;
}

.table-scroll td:nth-child(2),
.table-scroll th:nth-child(2) {
  text-align: left;
}

.total-points {
  color: #ffb000;
  font-weight: 800;
}


.logo-cell {
  width: 58px;
  text-align: center !important;
}

.points-team-logo {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 50%;
  border: 2px solid #ffb000;
  vertical-align: middle;
  display: inline-block;
}

.team-name-cell {
  text-align: left !important;
  font-weight: 600;
}

.standings-page header {
  position: relative;
}

.page-back-btn {
  position: absolute;
  top: 30px;
  right: 6%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: auto !important;
  max-width: none !important;
  margin: 0;
  padding: 14px 20px !important;
  background: #111217 !important;
  color: #f2f2f2 !important;
  border: 1px solid #383844 !important;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
}

.page-back-btn:hover {
  background: #1b1c22 !important;
  border-color: #ffb000 !important;
  color: #ffb000 !important;
}

@media (max-width: 600px) {
  .standings-page {
    padding-top: 0 !important;
  }

  .standings-page header {
    padding-top: 0 !important;
    margin-top: 0 !important;
  }

  .standings-page header h1 {
    margin-top: 2;
  }

  .player-details {
    display: block;
  }

  .player-info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .player-details p {
    margin: 6px 0 !important;
    line-height: 1.3;
  }

  .player-info-row p {
    flex: 1;
    min-width: 0;
    margin: 6px 0 !important;
    line-height: 1.3;
  }

  .player-info-row .page-back-btn {
    position: static !important;
    flex-shrink: 0;
    width: auto !important;
    margin: 0 !important;
    padding: 7px 10px !important;
    font-size: 12px;
  }

  .player-group-assignment {
    display: none;
  }

  .verified-subtitle,
  .verified-success-title {
    display: none;
  }
}

.qualification-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  padding: 5px 9px;
  border-radius: 6px;
  font-weight: 800;
  font-size: 13px;
}

.qualification-badge.qualified {
  color: #22c55e;
  background: rgba(34, 197, 94, 0.14);
  border: 1px solid rgba(34, 197, 94, 0.45);
}

.qualification-badge.eliminated {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.45);
}


.scheduled-matches-section {
  margin-top: 28px;
  padding: 20px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.scheduled-matches-section h2 {
  margin: 0 0 18px;
  color: #ffcc00;
  font-size: 22px;
}

.scheduled-matches-tabs {
  display: flex;
  gap: 10px;
  margin-bottom: 18px;
}

.scheduled-matches-tabs button {
  flex: 1;
  padding: 11px;
  border: 1px solid rgba(255, 204, 0, 0.4);
  border-radius: 8px;
  background: #252530;
  color: white;
  font-weight: 700;
  cursor: pointer;
}

.scheduled-matches-tabs button.active {
  background: #ffcc00;
  color: #111;
  border-color: #ffcc00;
}

.scheduled-matches-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
}

.scheduled-match-card {
  padding: 16px;
  border-radius: 12px;
  background: rgba(15, 20, 32, 0.8);
  border: 1px solid rgba(255, 204, 0, 0.3);
}


.scheduled-match-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  color: #ffcc00;
  font-size: 13px;
}

.match-group {
  justify-self: start;
  font-weight: 700;
}

.match-group.match-playoff-stage {
  color: #ff7a7a;
  letter-spacing: 0.4px;
}

.player-elimination-notice {
  margin-bottom: 18px;
  padding: 16px 18px;
  border-radius: 12px;
  background: linear-gradient(145deg, rgba(88, 12, 12, 0.55), rgba(24, 12, 14, 0.9));
  border: 1px solid rgba(255, 82, 82, 0.45);
  text-align: left;
}

.player-elimination-kicker {
  display: inline-block;
  margin-bottom: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 82, 82, 0.16);
  border: 1px solid rgba(255, 82, 82, 0.4);
  color: #ff9c9c;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.6px;
  text-transform: uppercase;
}

.player-elimination-title {
  display: block;
  color: #ff6b6b;
  font-size: 17px;
  font-weight: 900;
  letter-spacing: 0.6px;
}

.player-elimination-message {
  margin: 6px 0 0;
  color: #e8c5c5;
  font-size: 13px;
  line-height: 1.5;
}

.match-exact-date {
  justify-self: center;
  text-align: center;
  color: #ffffff;
  font-size: 11px;
  white-space: nowrap;
}

.match-relative-day {
  justify-self: end;
  display: inline-block;
  padding: 5px 10px;
  border-radius: 20px;
  color: #ffcc00;
  background: rgba(255, 204, 0, 0.13);
  border: 1px solid rgba(255, 204, 0, 0.4);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

.match-relative-day {
  display: inline-block;
  padding: 5px 10px;
  border-radius: 20px;
  color: #ffcc00;
  background: rgba(255, 204, 0, 0.13);
  border: 1px solid rgba(255, 204, 0, 0.4);
  font-size: 12px;
  font-weight: 800;
}

.match-relative-day.match-next-day {
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.13);
}

.match-relative-day.match-today {
  color: #86efac;
  background: rgba(34, 197, 94, 0.13);
}

.match-exact-date {
  color: #c5ccd8;
  font-size: 12px;
}

.scheduled-match-teams {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin: 22px 0;
  color: #ffffff;
}

.scheduled-match-teams span {
  color: #ff5252;
  font-weight: 800;
}

.scheduled-match-assigned {
  margin: 0;
  color: #b8c0ce;
  font-size: 13px;
}

.scheduled-match-map {
  margin: 4px 0 0;
  color: #8ecdf7;
  font-size: 13px;
  font-weight: 700;
}

.scheduled-matches-section p {
  overflow-wrap: anywhere;
}

@media (max-width: 480px) {
  .scheduled-matches-section {
    padding: 14px;
  }

  
  .scheduled-match-teams {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 100%;
    margin: 22px 0;
  }

  .scheduled-team {
    display: flex;
    align-items: center;
    flex: 1 1 0;
    min-width: 0;
    gap: 4px;
  }

  .scheduled-team-left {
    justify-content: flex-start;
  }

  .scheduled-team-right {
    justify-content: flex-end;
  }

  .scheduled-team strong {
    flex: 0 1 auto;
    min-width: 0;
    max-width: calc(100% - 26px);
    font-size: 11px;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .scheduled-team-left strong {
    text-align: left;
  }

  .scheduled-team-right strong {
    text-align: right;
  }

  .scheduled-team-logo {
    width: 22px;
    height: 22px;
    flex: 0 0 22px;
    object-fit: contain;
  }

  .scheduled-match-vs {
    flex: 0 0 28px;
    text-align: center;
    color: #ff5252;
    font-weight: 900;
    font-size: 13px;
  }
}

/* Historical seasons */
.seasons-section {
  margin-top: 28px;
  padding: 22px;
  border-radius: 14px;
  background: #0e0e13;
  border: 1px solid #383844;
  text-align: left;
}

.seasons-heading h2 {
  margin: 0 0 8px;
  color: #ffcc00;
}

.seasons-heading p {
  color: #b8c0ce;
  font-size: 13px;
}

.seasons-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 15px;
  margin-top: 20px;
}

.season-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 13px;
  width: 100%;
  padding: 22px;
  color: #fff;
  background: linear-gradient(145deg, #20202a, #121219);
  border: 1px solid rgba(255, 204, 0, 0.35);
  border-radius: 12px;
  text-align: left;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.season-card:hover {
  transform: translateY(-3px);
  border-color: #ffcc00;
}

.season-card-label {
  color: #ffcc00;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.4px;
}

.season-card strong {
  font-size: 23px;
}

.season-card-status {
  color: #b8c0ce;
  font-size: 12px;
}

.season-card-action {
  margin-top: 8px;
  color: #ffcc00;
  font-size: 11px;
  font-weight: 800;
}

.season-standings {
  margin-top: 25px;
}

.season-standings h3 {
  color: #ffcc00;
  margin: 20px 0;
}

.season-close-btn {
  padding: 9px 13px;
  color: #ffcc00;
  background: #17171e;
  border: 1px solid #383844;
  border-radius: 8px;
  cursor: pointer;
}

.season-table-scroll {
  width: 100%;
  overflow-x: auto;
}

.season-table {
  width: 100%;
  min-width: 600px;
  border-collapse: collapse;
}

.season-table th,
.season-table td {
  padding: 12px 10px;
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid #383844;
  font-size: 12px;
}

.season-table th {
  color: #ffcc00;
  background: #17171e;
}

.season-table td {
  color: #e2e3e8;
}

@media (max-width: 600px) {
  .seasons-section {
    padding: 14px;
  }

  .seasons-grid {
    grid-template-columns: 1fr;
  }
}


/* Past Seasons dashboard button */
.past-seasons-entry {
  margin: 28px 0;
}

.past-seasons-button {
  display: flex;
  align-items: center;
  gap: 15px;
  width: 100%;
  max-width: none !important;
  padding: 22px;
  color: #fff !important;
  background: linear-gradient(135deg, #20202a, #101015) !important;
  border: 1px solid rgba(255, 176, 0, 0.45) !important;
  border-radius: 14px !important;
  text-align: left;
  cursor: pointer;
}

.past-seasons-button:hover {
  border-color: #ffb000 !important;
  transform: translateY(-2px);
}

.past-seasons-icon {
  font-size: 32px;
}

.past-seasons-button strong {
  display: block;
  color: #ffb000;
  font-size: 19px;
}

.past-seasons-button small {
  display: block;
  margin-top: 6px;
  color: #c5c5cf;
  font-size: 12px;
}

.past-seasons-arrow {
  margin-left: auto;
  color: #ffb000;
  font-size: 25px;
}

/* Page-like seasons views */
.season-page {
  margin: 28px 0;
  padding: 24px;
  background: #0e0e13;
  border: 1px solid #383844;
  border-radius: 14px;
  text-align: left;
}

.season-page h2 {
  margin-top: 22px;
  color: #ffb000;
}

.season-page-subtitle {
  margin-bottom: 22px;
  color: #c5c5cf;
  font-size: 14px;
}

.season-back-button {
  width: auto !important;
  max-width: none !important;
  padding: 10px 15px !important;
  color: #ffb000 !important;
  background: #20202a !important;
  border: 1px solid #383844 !important;
  border-radius: 8px !important;
  cursor: pointer;
}

.season-back-button:hover {
  border-color: #ffb000 !important;
}

.season-page .seasons-grid {
  margin-top: 24px;
}

.season-page .season-card {
  max-width: none;
}

@media (max-width: 600px) {
  .season-page {
    padding: 15px;
  }

  .past-seasons-button {
    padding: 16px;
  }

  .past-seasons-button strong {
    font-size: 16px;
  }
}


/* Season matches page */
.season-matches-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
  margin-top: 20px;
}

.season-match-card {
  padding: 18px;
  background: #17171e;
  border: 1px solid #383844;
  border-radius: 10px;
}

.season-match-card h3 {
  margin-top: 0;
  color: #ffcc00;
}

.season-match-card p {
  color: #e2e3e8;
  font-size: 13px;
}


.winner-text {
  color: #22c55e;
  font-weight: 700;
}

.loser-text {
  color: #ef4444;
  font-weight: 700;
}


/* BOS Season 1 - Esports Playoff Bracket */
.playoff-section {
  margin-top: 34px;
  padding: 24px;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 80% 0%, #39200d 0%, transparent 45%),
    linear-gradient(145deg, #151116, #09090d 72%);
  border: 1px solid #75401f;
  border-radius: 16px;
  box-shadow: 0 0 24px #ff6b1512;
}

.playoff-heading {
  margin-bottom: 28px;
  text-align: center;
}

.playoff-kicker {
  color: #ff9e37;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 4px;
}

.playoff-heading h2 {
  margin: 8px 0;
  color: #ffbf47;
  font-size: clamp(25px, 4vw, 38px);
  font-weight: 900;
  letter-spacing: 2px;
  text-shadow: 0 0 18px #ff780744;
}

.playoff-heading p {
  color: #aaa5ad;
  font-size: 11px;
  letter-spacing: 3px;
}

.playoff-bracket {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 54px minmax(0, 1fr);
  align-items: stretch;
  gap: 12px;
}

.semi-finals-column {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 24px;
  min-width: 0;
}

.playoff-match {
  min-width: 0;
  padding: 16px;
  background: linear-gradient(145deg, #20171a, #101014);
  border: 1px solid #663b2b;
  border-radius: 12px;
}

.playoff-card-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  color: #ffb13b;
  font-size: 13px;
  font-weight: 900;
}

.playoff-format {
  padding: 4px 7px;
  color: #ffd58a;
  background: #432711;
  border: 1px solid #82501e;
  border-radius: 5px;
  font-size: 10px;
}

.playoff-date {
  margin: 10px 0;
  color: #aaa5ad;
  font-size: 12px;
}

.playoff-team-row,
.final-team-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding: 11px 9px;
  color: #eeeaf0;
  background: #0b0b0f;
  border: 1px solid #343039;
  border-radius: 7px;
}

.playoff-team-name,
.final-team-row > span:first-child {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 13px;
  font-weight: 700;
}

.playoff-team-identity {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1;
}

.final-team-row .playoff-team-identity > .final-team-name {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 13px;
  font-weight: 700;
}

.playoff-team-logo-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
}

.playoff-team-initials {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffc85a;
  background: #17131c;
  border: 1px solid rgba(255, 191, 71, 0.35);
  border-radius: 50%;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.02em;
}

.playoff-team-logo {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 32px;
  height: 32px;
  object-fit: cover;
  background: #0d0b10;
  border: 1px solid rgba(255, 191, 71, 0.6);
  border-radius: 50%;
}

.playoff-vs-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}

.playoff-vs-row-final {
  margin-top: 10px;
}

.playoff-vs {
  flex: 0 0 auto;
  color: #ffbd45;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 1px;
}

.playoff-score,
.final-team-row strong {
  color: #f5f0e7;
  font-size: 22px;
}

.playoff-team-winner {
  background: linear-gradient(100deg, #422a0b, #21180d) !important;
  border-color: #d99b31 !important;
}

.playoff-team-winner .playoff-score,
.final-team-row.playoff-team-winner strong {
  color: #ffca55;
}

.playoff-win-mark {
  color: #ffc34d;
  font-size: 10px;
  font-weight: 900;
}

.playoff-connectors {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  align-items: stretch;
  min-width: 0;
}

.connector-line {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffbd45;
  font-size: 30px;
  text-shadow: 0 0 12px #ff8b28;
}

.connector-line span {
  display: block;
  width: 100%;
  text-align: center;
}

.grand-final-card {
  align-self: center;
  border-color: #c18a2c;
  box-shadow: 0 0 24px #ffb52c12;
}

.grand-final-heading {
  color: #ffd16c;
}

.champion-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  margin-top: 18px;
  padding: 18px 8px;
  text-align: center;
  background: radial-gradient(ellipse, #4a300d, #17120b 72%);
  border: 1px solid #b8872e;
  border-radius: 10px;
}

.champion-trophy {
  color: #ffd05c;
  font-size: 32px;
}

.champion-label {
  color: #ffca55;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 2px;
}

.champion-panel strong {
  color: #fff0c4;
  font-size: clamp(17px, 2vw, 24px);
  overflow-wrap: anywhere;
}

.runner-up-label {
  color: #aaa5ad;
  font-size: 12px;
}

@media (max-width: 700px) {
  .playoff-section {
    padding: 14px;
  }

  .playoff-bracket {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .semi-finals-column {
    gap: 14px;
  }

  .playoff-connectors {
    flex-direction: row;
    justify-content: space-around;
    padding: 4px 0;
  }

  .connector-line {
    font-size: 24px;
  }

  .grand-final-card {
    width: auto;
  }
}

/* Season standings: qualification status */
.season-team-cell {
  white-space: nowrap;
}

.season-qualification-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 25px;
  margin-left: 10px;
  padding: 4px 7px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 800;
}

.season-qualified {
  color: #22c55e;
  background: rgba(34, 197, 94, 0.14);
  border: 1px solid rgba(34, 197, 94, 0.45);
}

.season-eliminated {
  color: #ef4444;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.45);
}

/* Add spacing between Season navigation buttons */
.season-page > .season-back-button {
  margin-right: 10px;
  margin-bottom: 10px;
}

/* Season champion and runner-up badges */

.season-result-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.season-champion {
  color: #ffca55;
  background: rgba(255, 176, 0, 0.14);
  border: 1px solid rgba(255, 176, 0, 0.5);
}

.season-runner-up {
  color: #d1d5db;
  background: rgba(148, 163, 184, 0.14);
  border: 1px solid rgba(148, 163, 184, 0.45);
}


.playoff-bracket {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 54px minmax(0, 1fr);
  align-items: stretch;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
}

.semi-finals-column {
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 24px;
  min-width: 0;
  width: 100%;
}

.playoff-match {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 16px;
  overflow-wrap: normal;
}

.playoff-team-name {
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: normal;
}

/* SEASON 3 PLAYOFF BRACKET */
.season-three-bracket {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  width: 100%;
}

.playoff-round-column {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 22px;
  min-width: 0;
}

.playoff-round-middle {
  padding-top: 70px;
}

.playoff-round-final {
  padding-top: 35px;
}

.playoff-flow-label {
  color: #f5c451;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.season-three-bracket .playoff-match {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

@media (max-width: 900px) {
  .season-three-bracket {
    grid-template-columns: 1fr;
  }

  .playoff-round-middle,
  .playoff-round-final {
    padding-top: 0;
  }

  .playoff-round-column {
    gap: 14px;
  }
}

/* SEASON 5 GRAND FINAL CARD */
.season-five-final {
  width: 100%;
  max-width: 520px;
  box-sizing: border-box;
  margin: 30px auto;
  padding: 28px;
  overflow: hidden;
  text-align: center;
  color: #fff;
  background:
    radial-gradient(ellipse at 50% 0%, #4a2a0b 0%, transparent 65%),
    linear-gradient(145deg, #1b1512, #0c0c11 75%);
  border: 1px solid #b87920;
  border-radius: 16px;
  box-shadow: 0 0 25px rgba(255, 176, 0, 0.09);
}

.season-five-final-header {
  position: relative;
  margin-bottom: 24px;
}

.season-five-kicker {
  display: block;
  color: #ffbd4a;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 3px;
}

.season-five-final-header h3 {
  margin: 12px 0;
  color: #ffd166;
  font-size: 26px;
  font-weight: 900;
}

.season-five-format {
  display: inline-block;
  padding: 6px 13px;
  color: #ffdc98;
  background: #432711;
  border: 1px solid #8d5721;
  border-radius: 7px;
  font-weight: 800;
}

.season-five-date {
  margin-bottom: 18px;
  color: #c5c5cf;
  font-size: 12px;
  letter-spacing: 2px;
}

.season-five-team {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding: 17px;
  background: #101014;
  border: 1px solid #38333a;
  border-radius: 10px;
  text-align: left;
}

.season-five-team span {
  min-width: 0;
  font-size: 17px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.season-five-team strong {
  flex-shrink: 0;
  font-size: 28px;
}

.season-five-team.winner {
  color: #ffcf65;
  background: linear-gradient(110deg, #3b290d, #1b160e);
  border-color: #d79a22;
}

.season-five-team.runner-up strong {
  color: #e8e8ee;
}

.season-five-champion {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-top: 24px;
  padding: 26px 15px;
  background: radial-gradient(ellipse at center, #35240b, #15110c 75%);
  border: 1px solid #a8741a;
  border-radius: 12px;
}

.season-five-trophy {
  color: #ffd166;
  font-size: 48px;
}

.season-five-champion-label {
  color: #ffcf65;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 3px;
}

.season-five-champion > strong {
  color: #fff0c2;
  font-size: 27px;
  overflow-wrap: anywhere;
}

.season-five-runner-up {
  color: #c5c5cf;
  font-size: 13px;
}

@media (max-width: 600px) {
  .season-five-final {
    padding: 20px 14px;
  }

  .season-five-final-header h3 {
    font-size: 22px;
  }

  .season-five-team {
    padding: 14px;
  }

  .season-five-team span {
    font-size: 15px;
  }

  .season-five-champion > strong {
    font-size: 23px;
  }
}

/* Dynamic playoff bracket for all seasons */
.dynamic-playoff-bracket {
  display: grid;
  grid-template-columns: repeat(
    auto-fit,
    minmax(min(100%, 260px), 1fr)
  );
  gap: 24px;
  align-items: start;
  width: 100%;
  box-sizing: border-box;
}

.dynamic-round-title {
  margin: 0 0 8px;
  color: #ffd166;
  font-size: 18px;
  font-weight: 800;
  text-align: center;
  overflow-wrap: anywhere;
}

.dynamic-playoff-bracket .playoff-round-column {
  min-width: 0;
  width: 100%;
}

.dynamic-playoff-bracket .playoff-match {
  width: 100%;
  box-sizing: border-box;
}

@media (max-width: 600px) {
  .dynamic-playoff-bracket {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
}

.playoff-progression {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid #49351f;
  color: #ffc34d;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.progression-arrow {
  font-size: 20px;
  line-height: 1;
  color: #ffbd45;
  text-shadow: 0 0 10px #ff8b28;
}

.matches-header-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 30px;
}

.match-search-box {
  width: 300px;
  max-width: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border: none;
  box-sizing: border-box;
  display: flex;
  align-items: center;
}

.search-icon {
  font-size: 20px;
}

.match-search-box .match-search-input {
  display: block;
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 12px 15px;
  background: #111217;
  border: 1px solid #383844;
  border-radius: 10px;
  color: white;
  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}

.match-search-input::placeholder {
  color: #888;
}

.match-search-count {
  text-align: left;
  color: #ffb000;
  font-size: 13px;
  margin-bottom: 15px;
}

@media (max-width: 600px) {
  .matches-header-actions {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    margin-bottom: 20px;
  }

  .matches-header-actions .season-back-button {
    flex: 0 0 auto;
    width: auto !important;
    margin: 0 !important;
    padding: 10px 12px !important;
    white-space: nowrap;
  }

  .match-search-box {
    flex: 1;
    min-width: 0;
    width: auto;
    max-width: none;
  }

  .match-search-box .match-search-input {
    width: 100%;
    min-width: 0;
    padding: 10px 8px;
    font-size: 12px;
  }
}

.player-group-assignment {
  margin: 28px 0;
  padding: 30px 20px;
  text-align: center;
  border: 1px solid rgba(255, 176, 0, 0.45);
  border-radius: 16px;
  background: linear-gradient(135deg, #191922, #101015);
}

.group-assignment-label {
  color: #aaa;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 2px;
}

.player-group-assignment h2 {
  color: #fff;
  font-size: 26px;
  font-weight: 800;
}

.player-group-assignment h2 span {
  color: #ffb000;
}

.player-group-assignment p {
  color: #aaa;
  line-height: 1.6;
}

.player-group-assignment strong {
  color: #fff;
}

/* MOBILE LIVE STANDINGS - REAL TABLE */
@media (max-width: 600px) {

  .standings-page {
    padding: 10px 5px;
    box-sizing: border-box;
  }

  .standings-card {
    width: 100%;
    max-width: 100%;
    padding: 12px 6px;
    box-sizing: border-box;
  }

  .points-section {
    width: 100%;
    padding: 10px 3px;
    box-sizing: border-box;
    overflow: hidden;
  }

  .points-group {
    width: 100%;
    min-width: 0;
  }

  .points-section .table-scroll {
    width: 100%;
    overflow-x: hidden;
  }

  .points-section .table-scroll table {
    width: 100%;
    min-width: 0;
    max-width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 10px;
  }

  .points-section .table-scroll th,
  .points-section .table-scroll td {
    padding: 7px 2px;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: normal;
    box-sizing: border-box;
    text-align: center;
    font-size: 10px;
  }

  /* Rank */
  .points-section .table-scroll th:nth-child(1),
  .points-section .table-scroll td:nth-child(1) {
    width: 6%;
  }

  /* Logo */
  .points-section .table-scroll th:nth-child(2),
  .points-section .table-scroll td:nth-child(2) {
    width: 10%;
  }

  /* Team */
  .points-section .table-scroll th:nth-child(3),
  .points-section .table-scroll td:nth-child(3) {
    width: 24%;
    text-align: left;
    overflow-wrap: anywhere;
  }

  /* Played, Wins, Losses */
  .points-section .table-scroll th:nth-child(4),
  .points-section .table-scroll td:nth-child(4),
  .points-section .table-scroll th:nth-child(5),
  .points-section .table-scroll td:nth-child(5),
  .points-section .table-scroll th:nth-child(6),
  .points-section .table-scroll td:nth-child(6) {
    width: 7%;
  }

  /* Round Points */
  .points-section .table-scroll th:nth-child(7),
  .points-section .table-scroll td:nth-child(7) {
    width: 14%;
  }

  /* Total Points */
  .points-section .table-scroll th:nth-child(8),
  .points-section .table-scroll td:nth-child(8) {
    width: 14%;
  }

  /* Status */
  .points-section .table-scroll th:nth-child(9),
  .points-section .table-scroll td:nth-child(9) {
    width: 11%;
  }

  .points-section .points-team-logo {
    width: 22px;
    height: 22px;
    max-width: 100%;
    object-fit: contain;
  }

  .points-section .logo-cell {
    width: auto;
  }

  .points-section .qualification-badge {
    min-width: 20px;
    padding: 3px 4px;
    font-size: 10px;
  }

  .points-section .total-points {
    font-size: 10px;
  }
}

/* VERY SMALL MOBILE */
@media (max-width: 360px) {

  .points-section .table-scroll th,
  .points-section .table-scroll td {
    padding: 6px 1px;
    font-size: 8px;
  }

  .points-section .points-team-logo {
    width: 18px;
    height: 18px;
  }

  .points-section .qualification-badge {
    min-width: 17px;
    padding: 2px;
    font-size: 9px;
  }
}

/* MOBILE RESPONSIVE - ALL PAST SEASON TABLES */
@media (max-width: 600px) {

  .season-page .season-table-scroll {
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
    box-sizing: border-box;
  }

  .season-page .season-groups-grid,
  .season-page .season-group-table {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }

  .season-page .season-table {
    width: 100%;
    min-width: 0 !important;
    max-width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    box-sizing: border-box;
    font-size: 9px;
  }

  .season-page .season-table th,
  .season-page .season-table td {
    padding: 7px 2px;
    font-size: 9px;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: normal;
    text-align: center;
    box-sizing: border-box;
  }

  /* Rank */
  .season-page .season-table th:first-child,
  .season-page .season-table td:first-child {
    width: 6%;
  }

  /* Team */
  .season-page .season-table th:nth-child(2),
  .season-page .season-table td:nth-child(2) {
    width: 20%;
    text-align: left;
  }

  /* Status */
  .season-page .season-table th:last-child,
  .season-page .season-table td:last-child {
    width: 16%;
    text-align: center;
  }


/* Champion / Runner-up badges on mobile */
.season-page .season-table th:last-child,
.season-page .season-table td:last-child {
  width: 21% !important;
  text-align: center;
}

.season-page .season-result-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  padding: 3px 2px;
  gap: 1px;
  font-size: 7px;
  line-height: 1.2;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: center;
  box-sizing: border-box;
}

  .season-page .season-table td:last-child {
    white-space: nowrap;
  }

  .season-page .season-qualification-badge {
    min-width: 17px;
    padding: 3px 4px;
    font-size: 9px;
    box-sizing: border-box;
  }
}

/* SEASON 1 PLAYOFFS - MOBILE LAYOUT */
@media (max-width: 600px) {

  .season-one-bracket {
    display: flex !important;
    flex-direction: column;
    width: 100%;
    gap: 16px;
  }

  .season-one-bracket .semi-finals-column {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .season-one-bracket .playoff-match {
    width: 100%;
    padding: 14px;
    box-sizing: border-box;
  }

  .season-one-bracket .playoff-connectors {
    display: none;
  }

  .season-one-bracket .playoff-team-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 10px;
    padding: 10px;
  }

  .season-one-bracket .playoff-team-name {
    min-width: 0;
    overflow-wrap: anywhere;
    word-break: normal;
    font-size: 13px;
  }

  .season-one-bracket .grand-final-card {
    width: 100%;
    align-self: stretch;
    margin-top: 4px;
  }

  .playoff-route-note {
    display: flex;
    flex-direction: column;
    gap: 7px;
    margin-top: 12px;
    padding: 10px;
    background: #17120d;
    border: 1px solid #49351f;
    border-radius: 8px;
    font-size: 11px;
    font-weight: 800;
  }

  .route-winner {
    color: #4ade80;
  }

  .route-loser {
    color: #f87171;
  }
}

@media (max-width: 600px) {
  .season-three-bracket {
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: 100%;
  }

  .season-three-bracket .playoff-round-column {
    width: 100%;
    min-width: 0;
    padding-top: 0;
    gap: 14px;
  }

  .season-three-bracket .playoff-match {
    width: 100%;
    box-sizing: border-box;
    padding: 14px;
  }

  .season-three-bracket .playoff-team-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }

  .season-three-bracket .playoff-route-note {
    display: flex;
    flex-direction: column;
    gap: 7px;
    margin-top: 12px;
    padding: 10px;
    text-align: center;
    background: #17120d;
    border: 1px solid #49351f;
    border-radius: 8px;
    font-size: 11px;
    font-weight: 800;
  }
}


.scheduled-match-teams {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 6px;
  box-sizing: border-box;
  margin: 22px 0;
}

.scheduled-team {
  display: flex;
  align-items: center;
  flex: 1 1 0;
  width: 0;
  max-width: none;
  min-width: 0;
  gap: 4px;
}

.scheduled-team-left {
  justify-content: flex-start;
}

.scheduled-team-right {
  justify-content: flex-end;
}

.scheduled-team strong {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.scheduled-team-left strong {
  text-align: left;
}

.scheduled-team-right strong {
  text-align: right;
}

.scheduled-team-logo {
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  object-fit: contain;
  border-radius: 50%;
  background: #fff;
  padding: 2px;
}

.scheduled-match-vs {
  flex: 0 0 auto;
  color: #ff5252;
  font-size: 13px;
  font-weight: 900;
  text-align: center;
  white-space: nowrap;
}

/* Past Seasons - Premium Dark Cards */
.season-card {
  background: linear-gradient(145deg, #20202a, #101016) !important;
  color: #ffffff !important;
  border: 1px solid rgba(255, 190, 50, 0.4);
  border-radius: 14px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}

.season-card-label {
  color: #ffbd45 !important;
}

.season-card strong {
  color: #ffffff !important;
}

.season-card-status {
  color: #c4c9d4 !important;
}

.season-card-action {
  color: #ffbd45 !important;
  font-weight: 800;
}

.season-card:hover {
  background: linear-gradient(145deg, #292936, #15151e) !important;
  border-color: #ffbd45;
  box-shadow: 0 5px 18px rgba(255, 189, 69, 0.12);
}

.rank-cell {
  white-space: nowrap;
  font-weight: 700;
}

.rank-change {
  display: inline-flex;
  align-items: center;
  margin-left: 5px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.rank-up {
  color: #22c55e;
}

.rank-down {
  color: #ef4444;
}


/* SEASON 7 PLAYOFF BRACKET */

.playoff-stage-heading {
  margin: 28px 0 16px;
  color: #ffbf47;
  text-align: center;
  font-size: 20px;
  font-weight: 900;
}

.season7-match-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.season7-match-grid .playoff-match {
  min-width: 0;
}

.season7-match-grid .playoff-team-row {
  margin-top: 7px;
}

@media (max-width: 600px) {
  .season7-match-grid {
    grid-template-columns: 1fr;
  }
}

.scheduled-team-score {
  color: #ffcc00;
  font-size: 20px;
  font-weight: 900;
  margin-top: 5px;
}
@media (max-width: 480px) {
  .scheduled-match-teams {
    display: grid !important;
    grid-template-columns:
      20px minmax(0, 1fr) 15px 20px 15px minmax(0, 1fr) 20px;
    align-items: center;
    gap: 2px;
    width: 100%;
    margin: 18px 0;
  }

  .scheduled-team {
    display: contents !important;
  }

  .scheduled-team-left > img {
    grid-column: 1;
    grid-row: 1;
  }

  .scheduled-team-left > strong:not(.scheduled-team-score) {
    grid-column: 2;
    grid-row: 1;
    text-align: left;
  }

  .scheduled-team-left .scheduled-team-score {
    grid-column: 3;
    grid-row: 1;
  }

  .scheduled-match-vs {
    grid-column: 4;
    grid-row: 1;
    font-size: 12px;
    text-align: center;
  }

  .scheduled-team-right .scheduled-team-score {
    grid-column: 5;
    grid-row: 1;
  }

  .scheduled-team-right > strong:not(.scheduled-team-score) {
    grid-column: 6;
    grid-row: 1;
    text-align: right;
  }

  .scheduled-team-right > img {
    grid-column: 7;
    grid-row: 1;
  }

  .scheduled-team-logo {
    width: 20px;
    height: 20px;
  }

  .scheduled-team-score {
    font-size: 12px !important;
    margin: 0 !important;
    text-align: center;
    white-space: nowrap;
  }

  .scheduled-team strong:not(.scheduled-team-score) {
    font-size: 10px;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
}


/* Responsive Match Teams and Scores */
.scheduled-match-teams {
  display: grid !important;
  grid-template-columns:
    clamp(18px, 5vw, 24px)
    minmax(0, 1fr)
    max-content
    max-content
    max-content
    minmax(0, 1fr)
    clamp(18px, 5vw, 24px) !important;

  align-items: center;
  justify-content: stretch;
  gap: clamp(2px, 0.8vw, 6px);
  width: 100%;
  box-sizing: border-box;
  margin: 18px 0;
}

.scheduled-match-teams .scheduled-team {
  display: contents !important;
}

/* Left Team Logo */
.scheduled-match-teams .scheduled-team-left .scheduled-team-logo {
  grid-column: 1;
  grid-row: 1;
  width: clamp(18px, 5vw, 24px);
  height: clamp(18px, 5vw, 24px);
  margin: 0;
  object-fit: contain;
}

/* Left Team Name */
.scheduled-match-teams .scheduled-team-left > strong:not(.scheduled-team-score) {
  grid-column: 2;
  grid-row: 1;
  text-align: left;
}

/* Left Score */
.scheduled-match-teams .scheduled-team-left .scheduled-team-score {
  grid-column: 3;
  grid-row: 1;
  text-align: center;
}

/* VS */
.scheduled-match-teams .scheduled-match-vs {
  grid-column: 4;
  grid-row: 1;
  text-align: center;
  white-space: nowrap;
  margin: 0;
  font-size: clamp(11px, 3vw, 14px);
}

/* Right Score */
.scheduled-match-teams .scheduled-team-right .scheduled-team-score {
  grid-column: 5;
  grid-row: 1;
  text-align: center;
}

/* Right Team Name */
.scheduled-match-teams .scheduled-team-right > strong:not(.scheduled-team-score) {
  grid-column: 6;
  grid-row: 1;
  text-align: right;
}

/* Right Team Logo */
.scheduled-match-teams .scheduled-team-right .scheduled-team-logo {
  grid-column: 7;
  grid-row: 1;
  width: clamp(18px, 5vw, 24px);
  height: clamp(18px, 5vw, 24px);
  margin: 0;
  object-fit: contain;
}

/* Team Names */
.scheduled-match-teams .scheduled-team strong:not(.scheduled-team-score) {
  min-width: 0;
  max-width: 100%;
  font-size: clamp(8px, 2.7vw, 12px);
  line-height: 1.2;
  font-weight: 800;
  overflow-wrap: anywhere;
  word-break: normal;
  margin: 0;
}

/* Scores */
.scheduled-match-teams .scheduled-team-score {
  font-size: clamp(10px, 3vw, 14px);
  font-weight: 900;
  color: #ffcc00;
  white-space: nowrap;
  margin: 0 !important;
  padding: 0;
}

/* ---------- Points table download ---------- */
.points-toolbar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
}

.points-toolbar h3 {
  width: 100%;
  margin: 0;
  text-align: center;
}

.download-wrapper {
  position: absolute;
  right: 0;
  top: 0;
}

.standings-card .download-trigger {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  box-sizing: border-box !important;
  flex: 0 0 42px !important;
  width: 42px !important;
  height: 42px !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 1px solid rgba(255, 176, 0, 0.55) !important;
  border-radius: 10px !important;
  background: #17171e !important;
  color: #ffb000 !important;
  cursor: pointer !important;
}

.standings-card .download-trigger:hover:not(:disabled) {
  background: #22222b !important;
  border-color: #ffb000 !important;
}

.standings-card .download-trigger:focus-visible {
  outline: 2px solid #ffb000 !important;
  outline-offset: 2px !important;
}

.standings-card .download-trigger:disabled {
  opacity: 0.45 !important;
  cursor: not-allowed !important;
}

.download-icon {
  display: block;
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  margin: 0;
}

.download-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  z-index: 60;
  min-width: 235px;
  padding: 6px;
  background: #17171e;
  border: 1px solid #383844;
  border-radius: 10px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55);
  text-align: left;
}

.standings-card .download-option {
  display: block !important;
  width: 100% !important;
  max-width: none !important;
  margin: 0 !important;
  padding: 10px 12px !important;
  border: 0 !important;
  border-radius: 7px !important;
  background: transparent !important;
  color: #fff !important;
  text-align: left !important;
  cursor: pointer !important;
}

.standings-card .download-option:hover:not(:disabled),
.standings-card .download-option:focus-visible {
  background: #24242e !important;
  outline: none !important;
}

.standings-card .download-option:disabled {
  opacity: 0.4 !important;
  cursor: not-allowed !important;
}

.download-option-label {
  display: block;
  color: #ffb000;
  font-size: 13px;
  font-weight: 800;
}

.download-option-sub {
  display: block;
  margin-top: 3px;
  color: #a9a9b5;
  font-size: 11px;
}

.playoff-download-menu {
  min-width: 255px;
  max-height: 70vh;
  overflow-y: auto;
}

.download-menu-heading {
  display: block;
  padding: 7px 12px 8px;
  color: #7f7f8c;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.6px;
  text-transform: uppercase;
}

.standings-card .download-option.download-option-back {
  margin-bottom: 4px !important;
  border-bottom: 1px solid #2c2c36 !important;
  border-radius: 7px 7px 0 0 !important;
}

.download-error {
  margin-top: 8px;
  color: #ff7777;
  font-size: 12px;
}

/* ---------- Off-screen JPG poster ---------- */
.points-export-poster {
  position: absolute;
  left: -10000px;
  top: 0;
  width: 1500px;
  box-sizing: border-box;
  padding: 60px 70px 46px;
  background: linear-gradient(160deg, #08080c 0%, #15151d 100%);
  color: #fff;
  font-family: Arial, Helvetica, sans-serif;
  text-align: left;
}

/* Both groups are captured on a wider canvas so the cards can sit side by side. */
.points-export-poster.is-both {
  width: 2400px;
  padding: 68px 78px 52px;
}

.points-export-poster.is-both .poster-logo {
  width: 140px;
  height: 140px;
  margin-right: 46px;
}

.points-export-poster.is-both .poster-kicker {
  font-size: 26px;
}

.points-export-poster.is-both .poster-title {
  margin-top: 12px;
  font-size: 76px;
}

.points-export-poster.is-both .poster-subtitle {
  font-size: 30px;
}

.points-export-poster.is-both .poster-stamp span:first-child {
  font-size: 30px;
}

.points-export-poster.is-both .poster-stamp span:last-child {
  font-size: 18px;
}

.points-export-poster.is-both .poster-groups {
  display: flex;
  align-items: flex-start;
  gap: 30px;
  margin-top: 52px;
}

.points-export-poster.is-both .poster-group-card {
  width: calc(50% - 15px);
  margin-bottom: 0;
}

.points-export-poster.is-both .poster-group-badge {
  padding: 12px 28px;
  font-size: 34px;
}

.points-export-poster.is-both .poster-group-count {
  font-size: 20px;
}

/* Both-groups layout: tighten the numeric columns and logo so the TEAM
   column has enough room for long names without widening the 2400px image. */
.points-export-poster.is-both .poster-table col.poster-col-rank {
  width: 70px;
}

.points-export-poster.is-both .poster-table col.poster-col-stat {
  width: 64px;
}

.points-export-poster.is-both .poster-table col.poster-col-rp {
  width: 84px;
}

.points-export-poster.is-both .poster-table col.poster-col-total {
  width: 94px;
}

.points-export-poster.is-both .poster-table col.poster-col-status {
  width: 96px;
}

.points-export-poster.is-both .poster-table th.poster-col-rank,
.points-export-poster.is-both .poster-table td.poster-col-rank {
  width: 70px;
}

.points-export-poster.is-both .poster-table th.poster-col-stat,
.points-export-poster.is-both .poster-table td.poster-col-stat {
  width: 64px;
}

.points-export-poster.is-both .poster-table th.poster-col-rp,
.points-export-poster.is-both .poster-table td.poster-col-rp {
  width: 84px;
}

.points-export-poster.is-both .poster-table th.poster-col-total,
.points-export-poster.is-both .poster-table td.poster-col-total {
  width: 94px;
}

.points-export-poster.is-both .poster-table th.poster-col-status,
.points-export-poster.is-both .poster-table td.poster-col-status {
  width: 96px;
}

.points-export-poster.is-both .poster-team-logo {
  width: 44px;
  height: 44px;
  margin-right: 14px;
}

.points-export-poster.is-both .poster-no-logo {
  width: 44px;
  margin-right: 14px;
}

.poster-top-accent {
  height: 8px;
  margin-bottom: 44px;
  border-radius: 4px;
  background: linear-gradient(90deg, #ffb000 0%, #ffd166 50%, #ffb000 100%);
}

.poster-header {
  display: flex;
  align-items: center;
}

.poster-logo {
  width: 118px;
  height: 118px;
  margin-right: 38px;
  padding: 16px;
  box-sizing: border-box;
  object-fit: contain;
  border: 2px solid rgba(255, 176, 0, 0.55);
  border-radius: 24px;
  background: #17171e;
}

.poster-title-block {
  flex: 1;
}

.poster-kicker {
  color: #ffb000;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 6px;
}

.poster-title {
  margin-top: 10px;
  font-size: 60px;
  font-weight: 900;
  letter-spacing: 1px;
  line-height: 1;
}

.poster-subtitle {
  margin-top: 14px;
  color: #cfcfd8;
  font-size: 25px;
  font-weight: 700;
  letter-spacing: 3px;
}

.poster-stamp {
  margin-left: 30px;
  padding-left: 30px;
  border-left: 2px solid rgba(255, 176, 0, 0.45);
  text-align: right;
}

.poster-stamp span {
  display: block;
}

.poster-stamp span:first-child {
  color: #ffb000;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 3px;
}

.poster-stamp span:last-child {
  margin-top: 6px;
  color: #9d9daa;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 2px;
}

.poster-groups {
  margin-top: 44px;
}

.poster-group-card {
  width: 100%;
  margin-bottom: 42px;
  padding: 30px 34px;
  box-sizing: border-box;
  border: 1px solid #383844;
  border-top: 4px solid #ffb000;
  border-radius: 18px;
  background: #111117;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

.poster-group-card:last-child {
  margin-bottom: 0;
}

.points-export-poster.is-single .poster-group-card {
  margin-bottom: 0;
}

.poster-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 22px;
  padding-bottom: 20px;
  border-bottom: 1px solid #383844;
}

.poster-group-badge {
  padding: 11px 26px;
  border-radius: 8px;
  background: #ffb000;
  color: #0b0b0f;
  font-size: 30px;
  font-weight: 900;
  letter-spacing: 2px;
}

.poster-group-count {
  color: #b9b9c4;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 2px;
}

.poster-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.poster-table col.poster-col-rank {
  width: 90px;
}

.poster-table col.poster-col-team {
  width: auto;
}

.poster-table col.poster-col-stat {
  width: 92px;
}

.poster-table col.poster-col-rp {
  width: 125px;
}

.poster-table col.poster-col-total {
  width: 130px;
}

.poster-table col.poster-col-status {
  width: 140px;
}

.poster-table th {
  padding: 16px 8px;
  background: #1d1d26;
  border-bottom: 2px solid #ffb000;
  color: #ffb000;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 1.5px;
  text-align: center;
}

.poster-table td {
  height: 68px;
  padding: 6px 10px;
  box-sizing: border-box;
  border-bottom: 1px solid #2c2c36;
  color: #f2f2f5;
  font-size: 22px;
  font-weight: 700;
  text-align: center;
}

.poster-table tbody tr:not(.poster-cut-row):nth-child(even) td {
  background: rgba(255, 255, 255, 0.025);
}

.poster-table th.poster-col-rank,
.poster-table td.poster-col-rank {
  width: 90px;
}

.poster-table th.poster-col-team,
.poster-table td.poster-col-team {
  width: auto;
}

.poster-table th.poster-col-stat,
.poster-table td.poster-col-stat {
  width: 92px;
}

.poster-table th.poster-col-rp,
.poster-table td.poster-col-rp {
  width: 125px;
}

.poster-table th.poster-col-total,
.poster-table td.poster-col-total {
  width: 130px;
}

.poster-table th.poster-col-status,
.poster-table td.poster-col-status {
  width: 140px;
}

.poster-table td.poster-col-team {
  text-align: left;
}

.poster-cut-row td {
  height: 48px;
  padding: 0;
  border-bottom: 2px solid #ffb000;
  background: #1a1a22;
  color: #ffb000;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 2px;
  text-align: center;
}

.poster-team-cell {
  display: flex;
  align-items: center;
}

.poster-team-logo {
  width: 56px;
  height: 56px;
  margin-right: 20px;
  flex-shrink: 0;
  object-fit: cover;
  border: 3px solid #ffb000;
  border-radius: 50%;
  background: #0e0e13;
  box-shadow: 0 0 0 4px rgba(255, 176, 0, 0.08);
}

.poster-no-logo {
  width: 56px;
  margin-right: 20px;
  color: #7b7b88;
  text-align: center;
}

.poster-team-name {
  overflow: hidden;
  font-size: 23px;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.poster-rank-chip {
  display: inline-flex;
  width: 46px;
  height: 46px;
  align-items: center;
  justify-content: center;
  border: 1px solid #383844;
  border-radius: 50%;
  background: #23232c;
  color: #fff;
  font-size: 22px;
  font-weight: 900;
}

.poster-rank-chip.rank-1 {
  border-color: #ffd76a;
  background: linear-gradient(180deg, #ffd76a, #ffb000);
  color: #0b0b0f;
}

.poster-rank-chip.rank-2 {
  border-color: #e5e7eb;
  background: linear-gradient(180deg, #e5e7eb, #9ca3af);
  color: #0b0b0f;
}

.poster-rank-chip.rank-3 {
  border-color: #f0a46a;
  background: linear-gradient(180deg, #f0a46a, #b45309);
  color: #fff;
}

.poster-row-gold td {
  background: rgba(255, 176, 0, 0.07);
}

.poster-row-silver td {
  background: rgba(229, 231, 235, 0.05);
}

.poster-row-bronze td {
  background: rgba(180, 83, 9, 0.07);
}

.poster-row-qualified td:first-child {
  box-shadow: inset 6px 0 0 #22c55e;
}

.poster-row-eliminated {
  opacity: 0.72;
}

.poster-row-eliminated td:first-child {
  box-shadow: inset 6px 0 0 #ef4444;
}

.poster-total-pill {
  display: inline-block;
  min-width: 66px;
  padding: 7px 12px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 176, 0, 0.5);
  border-radius: 999px;
  background: rgba(255, 176, 0, 0.14);
  color: #ffb000;
  font-size: 24px;
  font-weight: 900;
}

.poster-status {
  display: inline-block;
  min-width: 62px;
  padding: 7px 12px;
  box-sizing: border-box;
  border-radius: 8px;
  font-size: 19px;
  font-weight: 900;
  text-align: center;
}

.poster-status-q {
  border: 1px solid rgba(34, 197, 94, 0.45);
  background: rgba(34, 197, 94, 0.14);
  color: #22c55e;
}

.poster-status-e {
  border: 1px solid rgba(239, 68, 68, 0.45);
  background: rgba(239, 68, 68, 0.14);
  color: #ef4444;
}

.poster-status-up {
  color: #22c55e;
}

.poster-status-down {
  color: #ef4444;
}

.poster-status-none {
  color: #7b7b88;
}

.poster-qual-note {
  margin-top: 18px;
  color: #9a9aa6;
  font-size: 15px;
  font-weight: 700;
  text-align: right;
}

.poster-qual-dot,
.poster-elim-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin: 0 6px 0 18px;
  border-radius: 50%;
}

.poster-qual-dot {
  background: #22c55e;
}

.poster-elim-dot {
  background: #ef4444;
}

.poster-footer {
  display: flex;
  justify-content: space-between;
  margin-top: 42px;
  padding-top: 24px;
  border-top: 1px solid #383844;
  color: #8a8a96;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1px;
}

/* ---------- Season 7 eliminators download ---------- */
.playoff-download-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin: 0 0 24px;
}

.playoff-download-label {
  color: #b9b9c4;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 2px;
}

.playoff-download-wrapper,
.playoff-download-toolbar .playoff-download-wrapper {
  position: relative;
}

.playoff-download-wrapper .download-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  box-sizing: border-box;
  border: 1px solid rgba(255, 176, 0, 0.55);
  border-radius: 10px;
  background: #17171e;
  color: #ffb000;
  cursor: pointer;
}

.playoff-download-wrapper .download-trigger:hover:not(:disabled) {
  background: #22222b;
  border-color: #ffb000;
}

.playoff-download-wrapper .download-trigger:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.playoff-schedule-line {
  margin: 10px 0 0;
  padding-top: 10px;
  border-top: 1px dashed #3a3a46;
  color: #ffd58a;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  letter-spacing: 0.3px;
}

/* ---------- Eliminators JPG poster ---------- */
.playoff-export-poster {
  position: absolute;
  left: -10000px;
  top: 0;
  width: 2400px;
  box-sizing: border-box;
  padding: 62px 70px 52px;
  background:
    radial-gradient(circle at 10% 0%, rgba(255, 176, 0, 0.14), transparent 36%),
    radial-gradient(circle at 100% 100%, rgba(255, 176, 0, 0.08), transparent 42%),
    linear-gradient(155deg, #07070a 0%, #111119 48%, #07070a 100%);
  color: #fff;
  font-family: Arial, Helvetica, sans-serif;
  text-align: left;
}

.playoff-export-poster.is-single {
  width: 1500px;
}

.playoff-export-poster .poster-top-accent {
  height: 10px;
  margin-bottom: 38px;
}

.playoff-poster-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 40px;
  padding-bottom: 34px;
  border-bottom: 2px solid rgba(255, 176, 0, 0.28);
}

.playoff-poster-brand {
  display: flex;
  align-items: center;
  gap: 34px;
  min-width: 0;
}

.playoff-poster-logo-frame {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 190px;
  height: 190px;
  border: 2px solid rgba(255, 176, 0, 0.5);
  border-radius: 28px;
  background: linear-gradient(160deg, #1b1b24, #0c0c11);
  box-shadow:
    0 0 0 8px rgba(255, 176, 0, 0.06),
    0 24px 50px rgba(0, 0, 0, 0.5);
}

.playoff-export-poster .poster-logo.playoff-poster-logo {
  position: static;
  inset: auto;
  display: block;
  flex: 0 0 auto;
  width: 150px;
  height: 150px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  object-fit: contain;
}


.playoff-export-poster .poster-kicker {
  font-size: 28px;
  letter-spacing: 8px;
}

.playoff-export-poster .poster-title {
  margin-top: 14px;
  font-size: 84px;
  letter-spacing: 0.5px;
  line-height: 1;
}

.playoff-title-accent {
  color: #ffb000;
  text-shadow: 0 0 34px rgba(255, 176, 0, 0.35);
}

.playoff-export-poster .poster-subtitle {
  margin-top: 18px;
  color: #d8d8e2;
  font-size: 28px;
  letter-spacing: 5px;
}

.playoff-poster-stamp {
  flex: 0 0 auto;
  width: 330px;
  padding: 28px 30px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 176, 0, 0.45);
  border-radius: 18px;
  background: linear-gradient(160deg, rgba(255, 176, 0, 0.13), rgba(255, 176, 0, 0.02));
  text-align: center;
}

.playoff-stamp-label {
  display: block;
  color: #ffb000;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: 5px;
}

.playoff-stamp-line {
  display: block;
  width: 64px;
  height: 2px;
  margin: 14px auto;
  background: rgba(255, 176, 0, 0.55);
}

.playoff-stamp-title {
  display: block;
  color: #fff;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 2px;
}

.playoff-stamp-sub {
  display: block;
  margin-top: 10px;
  color: #b9b9c4;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1.5px;
}

.playoff-poster-ribbon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  margin: 30px 0 34px;
  padding: 18px 26px;
  border: 1px solid rgba(255, 176, 0, 0.25);
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(255, 176, 0, 0.16), rgba(255, 176, 0, 0.02));
}

.playoff-ribbon-main {
  display: flex;
  align-items: center;
  gap: 16px;
  color: #ffb000;
  font-size: 19px;
  font-weight: 900;
  letter-spacing: 4px;
}

.playoff-ribbon-main i {
  width: 40px;
  height: 2px;
  background: #ffb000;
}

.playoff-ribbon-side {
  color: #cfcfd8;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 2px;
}

.playoff-poster-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px;
}

.playoff-poster-grid.is-single {
  grid-template-columns: 1fr;
}

.playoff-poster-match {
  position: relative;
  overflow: hidden;
  padding: 0 34px 30px;
  border: 1px solid #34343f;
  border-top: 5px solid #ffb000;
  border-radius: 18px;
  background: linear-gradient(160deg, #15151d 0%, #0e0e13 100%);
  box-shadow: 0 24px 55px rgba(0, 0, 0, 0.45);
}

.playoff-poster-card-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 0 -34px 26px;
  padding: 20px 34px;
  border-bottom: 1px solid #34343f;
  background: rgba(255, 176, 0, 0.06);
}

.playoff-poster-match-no {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 10px;
  background: #ffb000;
  color: #15120a;
  font-size: 20px;
  font-weight: 900;
}

.playoff-poster-match-label {
  flex: 1;
  color: #fff;
  font-size: 23px;
  font-weight: 900;
  letter-spacing: 2px;
}

.playoff-poster-bo {
  flex: 0 0 auto;
  padding: 8px 14px;
  border: 1px solid rgba(255, 176, 0, 0.5);
  border-radius: 7px;
  color: #ffd58a;
  font-size: 15px;
  font-weight: 900;
  letter-spacing: 1px;
}

.playoff-poster-team-row {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 18px 20px;
  border: 1px solid #2c2c36;
  border-radius: 14px;
  background: #1a1a22;
}

.playoff-poster-team-row.is-away {
  background: #191921;
}

.playoff-poster-seed {
  flex: 0 0 auto;
  min-width: 54px;
  padding: 10px 0;
  border-radius: 8px;
  background: #ffb000;
  color: #15120a;
  font-size: 16px;
  font-weight: 900;
  text-align: center;
  letter-spacing: 0.5px;
}

.playoff-poster-seed.seed-b {
  border: 1px solid rgba(255, 176, 0, 0.4);
  background: #2b2b36;
  color: #ffd58a;
}

.playoff-poster-logo-wrap {
  position: relative;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  overflow: hidden;
  border: 3px solid rgba(255, 176, 0, 0.75);
  border-radius: 50%;
  background: #0b0b10;
  box-shadow: 0 0 0 5px rgba(255, 176, 0, 0.08);
}

.playoff-poster-logo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.playoff-poster-initials {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #ffb000;
  font-size: 24px;
  font-weight: 900;
}

.playoff-poster-name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  color: #f7f7fa;
  font-size: 32px;
  font-weight: 900;
  line-height: 1.12;
  letter-spacing: 0.4px;
}

.playoff-poster-vs-row {
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 20px 0;
}

.playoff-vs-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, #3a3a46, transparent);
}

.playoff-poster-vs {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  box-sizing: border-box;
  border: 2px solid rgba(255, 176, 0, 0.6);
  border-radius: 50%;
  background: #1b1710;
  color: #ffb000;
  font-size: 18px;
  font-weight: 900;
  letter-spacing: 1px;
}

.playoff-poster-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px dashed #3a3a46;
}

.playoff-poster-when {
  color: #ffd58a;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.3px;
}

.playoff-poster-host {
  color: #a7a7b4;
  font-size: 16px;
  font-weight: 700;
}

.playoff-poster-map {
  color: #8ecdf7;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: 0.3px;
}

.playoff-poster-when.is-tbd,
.playoff-poster-map.is-tbd,
.playoff-poster-host.is-tbd {
  color: #7b7b88;
}

.playoff-export-poster .poster-footer.playoff-poster-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-top: 40px;
  padding-top: 26px;
  border-top: 2px solid rgba(255, 176, 0, 0.28);
  color: #8f8f9c;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 1.2px;
}

.playoff-footer-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #ffb000;
}

.playoff-footer-brand img {
  width: 34px;
  height: 34px;
  padding: 3px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 176, 0, 0.4);
  border-radius: 8px;
  background: #0e0e13;
  object-fit: contain;
}

.playoff-footer-center {
  color: #a9a9b5;
}

.playoff-footer-date {
  color: #8f8f9c;
}

/* Single-match poster gets a larger, showcase layout */
.playoff-export-poster.is-single .playoff-poster-match {
  padding-bottom: 36px;
}

.playoff-export-poster.is-single .playoff-poster-team-row {
  gap: 24px;
  padding: 24px 28px;
}

.playoff-export-poster.is-single .playoff-poster-seed {
  min-width: 64px;
  font-size: 18px;
}

.playoff-export-poster.is-single .playoff-poster-logo-wrap {
  width: 118px;
  height: 118px;
}

.playoff-export-poster.is-single .playoff-poster-initials {
  font-size: 30px;
}

.playoff-export-poster.is-single .playoff-poster-name {
  font-size: 40px;
}

.playoff-export-poster.is-single .playoff-poster-when {
  font-size: 22px;
}

.playoff-export-poster.is-single .playoff-poster-host {
  font-size: 18px;
}

.playoff-export-poster.is-single .playoff-poster-map {
  font-size: 20px;
}

@media (max-width: 600px) {
  .playoff-download-toolbar {
    justify-content: center;
  }

  .points-toolbar {
    justify-content: center;
    box-sizing: border-box;
    padding: 0 50px;
  }

  .points-toolbar h3 {
    font-size: 15px;
  }

  .download-wrapper {
    position: absolute;
    right: 0;
    top: 0;
    margin-top: 0;
  }

  .download-menu {
    right: 0;
    transform: none;
    min-width: 220px;
  }
}

/* Season 7 Playoff Scheduled Match Alignment */
.scheduled-playoff-card .scheduled-match-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    "stage status"
    "date date";
  align-items: center;
  gap: 12px 8px;
}

.scheduled-playoff-card .match-group {
  grid-area: stage;
  min-width: 0;
  text-align: left;
}

.scheduled-playoff-card .match-relative-day {
  grid-area: status;
  justify-self: end;
  white-space: nowrap;
  margin: 0;
}

.scheduled-playoff-card .match-exact-date {
  grid-area: date;
  text-align: center;
  white-space: normal;
}

.scheduled-playoff-card .scheduled-match-teams {
  margin: 24px 0;
}

/* Scheduled Matches - League + Playoff Header Alignment */
.scheduled-match-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    "stage status"
    "date date";
  align-items: center;
  gap: 12px 8px;
}

.scheduled-match-header .match-group {
  grid-area: stage;
  justify-self: start;
  min-width: 0;
  white-space: nowrap;
  text-align: left;
}

.scheduled-match-header .match-relative-day {
  grid-area: status;
  justify-self: end;
  white-space: nowrap;
  margin: 0;
}

.scheduled-match-header .match-exact-date {
  grid-area: date;
  justify-self: center;
  text-align: center;
  white-space: normal;
}

</style>