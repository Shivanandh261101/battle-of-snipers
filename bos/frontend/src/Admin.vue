
<template>
  <div class="admin-page">
    <div class="admin-background"></div>

    <header class="topbar">
      <div class="brand">
        <img :src="adminLogo" alt="Battle of Snipers logo" class="brand-icon" />
        <div>
          <h2>BATTLE OF SNIPERS</h2>
          <p>SEASON 7 · ADMIN PANEL</p>
        </div>
      </div>
      
      <button class="back-btn" @click="$emit('close')"> ← {{ backButtonLabel }} </button>
    </header>

    <!-- ADMIN LOGIN -->
    <main v-if="!isLoggedIn" class="login-wrapper">
      <section class="login-card">
        <div class="shield">♜</div>
        <p class="eyebrow">RESTRICTED ACCESS</p>
        <h1>Admin Login</h1>
        <p class="subtitle"> Sign in to manage tournament registrations. </p>

        <form @submit.prevent="login">
          <label for="username">Admin Username</label>
          <input id="username" v-model.trim="username" type="text" placeholder="Enter username" autocomplete="username" required />

          <label for="password">Password</label>
          <input id="password" v-model="password" type="password" placeholder="Enter password" autocomplete="current-password" required />

          <p v-if="errorMessage" class="error-message">  {{ errorMessage }} </p>

          <button class="primary-btn" type="submit" :disabled="loading"> {{ loading ? "VERIFYING..." : "LOGIN TO DASHBOARD →" }} </button>
        </form>

        <p class="secure-note">🔒 Authorized administrators only</p>
      </section>
    </main>

    <!-- ADMIN DASHBOARD -->
    <main v-else class="dashboard">
      <div class="dashboard-heading">
        <div>
          <p class="eyebrow">TOURNAMENT MANAGEMENT</p>
          <h1>Admin Dashboard</h1>
        </div>

        <div class="header-actions">
          <button class="secondary-btn" @click="loadRegistrations"> ↻ Refresh </button>
          <button class="logout-btn" @click="logout"> Logout </button>
        </div>
      </div>

      <div class="stats-grid">
        <section class="stat-card">
          <span class="stat-label">TOTAL REGISTERED TEAMS</span>
          <strong> {{ registrations.length }} </strong>
        </section>

        <section class="stat-card">
          <span class="stat-label">TEAM LOGOS</span>
          <strong> {{ logoCount }} </strong>
        </section>
      </div>
      
      <section class="table-card tournament-settings">
        <div class="table-heading">
          <div>
            <h2>Tournament Mode</h2>
          </div>
          <button class="secondary-btn" type="button" @click="loadTournamentMode" :disabled="savingSettings"> Refresh Mode </button>
        </div>
        
        <p v-if="settingsError" class="error-message"> {{ settingsError }} </p>
        
        <div class="mode-options">
          <div class="mode-row">
            <div>
              <h3>Registration Open</h3>
              <p>Allow new players to register.</p>
            </div>
            <button type="button" class="mode-btn" :class="{ active: registrationOpen }" :disabled="savingSettings || settingsLoading" @click="setTournamentMode('registration')"> {{ registrationOpen ? "ON" : "OFF" }} </button>
          </div>
          
          <div class="mode-row">
            <div>
              <h3>Tournament Started</h3>
              <p>Show the live tournament page.</p>
            </div>
            <button type="button" class="mode-btn" :class="{ active: tournamentStarted }" :disabled="savingSettings || settingsLoading" @click="setTournamentMode('started')"> {{ tournamentStarted ? "ON" : "OFF" }} </button>
          </div>
        </div>
      </section>
      
      <section v-if="!registrationOpen && !tournamentStarted" class="table-card match-settings-card">
        <div class="table-heading match-settings-heading">
          <h2>Match Settings</h2>
          <button class="primary-btn" type="button" :disabled="savingSettings || settingsLoading" @click="saveMatchSettings"> {{ savingSettings ? "SAVING..." : "SAVE MATCH SETTINGS" }} </button>
        </div>
        
        <div class="match-settings-grid">
          <div class="match-setting-item">
            <h3>Matches Per Team</h3>
            <select v-model.number="matchesPerTeam" :disabled="savingSettings || settingsLoading || groupATeamCount < 2 || groupATeamCount !== groupBTeamCount">
              <option :value="null">Select matches</option>
              <option v-for="count in groupAMatchOptions" :key="count" :value="count"> {{ count }} matches per team </option>
            </select>
          </div>
          
          <div class="match-setting-item">
            <h3>Qualifiers Per Group</h3>
            <select v-model.number="qualifiersPerGroup" :disabled="savingSettings || settingsLoading || qualifierOptions.length === 0">
              <option :value="null">Select qualifiers</option>
              <option v-for="count in qualifierOptions" :key="count" :value="count"> Top {{ count }} teams </option>
            </select>
          </div>
        </div>
      </section>

      <!-- SCHEDULE MATCHES CARD -->
      <section v-if="!registrationOpen && !tournamentStarted" class="table-card schedule-matches-card">
        <div class="table-heading">
          <div>
            <h2>Schedule Matches</h2>
            <p>Assign teams, match date, time and match coordinator.</p>
          </div>
        </div>

        <form class="schedule-match-form" @submit.prevent="scheduleMatch">
          <div class="schedule-group-assigned-row">
            <div>
              <label for="scheduleGroup">Select Group</label>
              <select id="scheduleGroup" v-model="scheduleGroup" @change="resetScheduleTeams" required>
                <option value="A">Group A</option>
                <option value="B">Group B</option>
              </select>
            </div>
            
            <div>
              <label for="scheduleAssignedTo">Assigned To</label>
              <input id="scheduleAssignedTo" v-model.trim="scheduleAssignedTo" type="text" placeholder="Enter admin/person name" required/>
            </div>
          </div>
          <div class="schedule-team-row">
            <div>
              <label for="scheduleTeam1">Team 1</label>
              <select id="scheduleTeam1" v-model="scheduleTeam1" @change="scheduleTeam2 = ''" required>
                <option value="" disabled>Select team</option>
                <option v-for="team in scheduleGroupTeams" :key="team._id" :value="team._id"> {{ team.teamName }} </option>
              </select>
            </div>
            <span class="schedule-vs">VS</span>
            <div>
              <label for="scheduleTeam2">Team 2</label>
              <select id="scheduleTeam2" v-model="scheduleTeam2" required>
                <option value="" disabled>Select team</option>
                <option v-for="team in scheduleGroupTeams.filter(team => String(team._id) !== String(scheduleTeam1))" :key="team._id" :value="team._id" :disabled="isScheduleOpponentDisabled(team._id)"> {{ team.teamName }} {{ isScheduleOpponentDisabled(team._id) ? '(Already Scheduled)' : '' }} </option>
              </select>
            </div>
          </div>
          
<div class="schedule-date-time-row">
  <div class="schedule-date-field">
    <label for="scheduleDate">Match Date</label>
    <input id="scheduleDate" v-model="scheduleDate" type="date" required />
  </div>

  <div class="schedule-time-field">
    <label for="scheduleTime">Match Time</label>
    <input id="scheduleTime" v-model="scheduleTime" type="time" required />
  </div>

  <button
    type="button"
    class="edit-scheduled-matches-btn"
    @click="showScheduledMatches = true; loadScheduledMatches()"
  >
    EDIT SCHEDULED MATCHES
  </button>
</div>

          
          <div v-if="showScheduledMatches" class="scheduled-matches-overlay" @click.self="showScheduledMatches = false">
            <section class="scheduled-matches-panel" role="dialog" aria-modal="true" aria-labelledby="scheduledMatchesTitle">
              <div class="scheduled-matches-panel-header">
                <div class="scheduled-matches-title">
                  <span class="scheduled-matches-eyebrow">TOURNAMENT CONTROL</span>
                  <h3 id="scheduledMatchesTitle">Manage Scheduled Matches</h3>
                  <p>View, filter and update your scheduled fixtures.</p>
                </div>
                <button type="button" class="close-scheduled-matches-btn" @click="showScheduledMatches = false"> CLOSE </button>
              </div>
              
              <div class="scheduled-match-toolbar">

  <div class="scheduled-match-filters">
    <button type="button"
      :class="{ active: scheduledMatchFilter === 'all' }"
      @click="scheduledMatchFilter = 'all'">
      ALL MATCHES
    </button>

    <button type="button"
      :class="{ active: scheduledMatchFilter === 'upcoming' }"
      @click="scheduledMatchFilter = 'upcoming'">
      UPCOMING
    </button>

    <button type="button"
      :class="{ active: scheduledMatchFilter === 'completed' }"
      @click="scheduledMatchFilter = 'completed'">
      COMPLETED
    </button>
  </div>

  <div class="scheduled-match-search">
    <input
      type="text"
      v-model="scheduledMatchSearch"
      placeholder="Search team..."
    />
  </div>

</div>
              
              <div v-if="filteredScheduledMatches.length === 0" class="scheduled-match-empty">
                No scheduled matches found.
              </div>
              
              <div v-else class="scheduled-match-list">
                <div v-for="match in filteredScheduledMatches" :key="match._id" class="scheduled-match-item">
                  <h4>{{ match.team1Name }} vs {{ match.team2Name }}</h4>
                  <p>Group: {{ match.group }}</p>
                  <p>Assigned To: {{ match.assignedTo }}</p>
                  <p>Match Date: {{ new Date(match.matchDate).toLocaleString() }}</p>
                  <div class="scheduled-match-actions">
                    <button type="button" class="edit-match-btn" @click="editScheduledMatch(match)"> EDIT </button>
                    <button type="button" class="delete-match-btn" @click="deleteScheduledMatch(match)"> DELETE </button>
                  </div>
                </div>
              </div>

              <div v-if="editingScheduledMatchId" class="edit-scheduled-match-form">
                <h3>Edit Scheduled Match</h3>
                <label for="editScheduleGroup">Group</label>
                <select id="editScheduleGroup" v-model="editScheduleGroup" @change="editScheduleTeam1 = ''; editScheduleTeam2 = ''" required>
                  <option value="A">Group A</option>
                  <option value="B">Group B</option>
                </select>
            
                <label for="editScheduleTeam1">Team 1</label>
                <select id="editScheduleTeam1" v-model="editScheduleTeam1" required>
                  <option v-for="team in editScheduleGroupTeams" :key="team._id" :value="team._id"> {{ team.teamName }} </option>
                </select>
                
                <label for="editScheduleTeam2">Team 2</label>
                <select id="editScheduleTeam2" v-model="editScheduleTeam2" required>
                  <option v-for="team in editScheduleGroupTeams" :key="team._id" :value="team._id" :disabled="isEditOpponentDisabled(team._id)"> {{ team.teamName }} {{ isEditOpponentDisabled(team._id) ? '(Already Scheduled)' : '' }} </option>
                </select>
                
                <label for="editScheduleAssignedTo">Assigned To</label>
                <input id="editScheduleAssignedTo" v-model.trim="editScheduleAssignedTo" type="text" placeholder="Enter admin/person name" required/>
                <label for="editScheduleDate">Match Date</label>
                <input id="editScheduleDate" v-model="editScheduleDate" type="date" required/>
                <label for="editScheduleTime">Match Time</label>
                <input id="editScheduleTime" v-model="editScheduleTime" type="time" required/>
                <button type="button" class="cancel-edit-match-btn" @click="editingScheduledMatchId = ''"> CANCEL EDIT </button>
                <button type="button" class="primary-btn" @click="saveScheduledMatchEdits"> SAVE CHANGES </button>
              </div>

              <div v-if="editingCompletedMatchId" class="edit-scheduled-match-form edit-completed-match-form">
                <h3>Edit Completed Match Teams</h3>
                <p class="edit-completed-hint">
                  This match is already completed, so the date and time cannot be changed.
                  Pick the correct teams from the dropdowns below.
                </p>

                <label for="editCompletedGroup">Group</label>
                <select
                  id="editCompletedGroup"
                  v-model="editScheduleGroup"
                  @change="editScheduleTeam1 = ''; editScheduleTeam2 = ''"
                  required
                >
                  <option value="A">Group A</option>
                  <option value="B">Group B</option>
                </select>

                <label for="editCompletedTeam1">Team 1</label>
                <select id="editCompletedTeam1" v-model="editScheduleTeam1" required>
                  <option value="" disabled>Select team</option>
                  <option v-for="team in editScheduleGroupTeams" :key="team._id" :value="team._id">
                    {{ team.teamName }}
                  </option>
                </select>

                <label for="editCompletedTeam2">Team 2</label>
                <select id="editCompletedTeam2" v-model="editScheduleTeam2" required>
                  <option value="" disabled>Select team</option>
                  <option
                    v-for="team in editScheduleGroupTeams"
                    :key="team._id"
                    :value="team._id"
                    :disabled="isEditOpponentDisabled(team._id)"
                  >
                    {{ team.teamName }} {{ isEditOpponentDisabled(team._id) ? '(Already Scheduled)' : '' }}
                  </option>
                </select>

                <button type="button" class="cancel-edit-match-btn" @click="closeCompletedMatchEdit"> CANCEL EDIT </button>
                <button
                  type="button"
                  class="primary-btn"
                  :disabled="savingCompletedEdit"
                  @click="saveCompletedMatchEdits"
                >
                  {{ savingCompletedEdit ? "SAVING..." : "SAVE CHANGES" }}
                </button>
              </div>
            </section>
          </div>

          <p v-if="scheduleError" class="error-message"> {{ scheduleError }} </p>
          <button class="primary-btn" type="submit"> SCHEDULE MATCH </button>
        </form>
      </section>
      
      <div class="match-panels">
        <section v-if="!registrationOpen && tournamentStarted" class="table-card match-entry-card">
          <div class="table-heading">
            <div>
              <h2>Match Entry</h2>
              <p>Record a match result for Group A or Group B.</p>
            </div>
          </div>
          
          <p v-if="matchError" class="error-message"> {{ matchError }} </p>
          <p v-if="matchMessage" class="success-message"> {{ matchMessage }} </p>
          
          <form class="match-form" @submit.prevent="saveMatch">
            <label for="matchGroup">Select Group</label>
            <select id="matchGroup" v-model="matchGroup" @change="resetMatchSelection" required>
              <option value="A">Group A</option>
              <option value="B">Group B</option>
            </select>
            
            <label for="winnerId">Winner Team</label>
            <select id="winnerId" v-model="winnerId" required>
              <option value="" disabled>Select winner</option>
              <option v-for="team in matchGroupTeams" :key="team._id" :value="team._id"> {{ team.teamName }} </option>
            </select>

    <label for="loserId">Loser Team</label>
    <select id="loserId" v-model="loserId" required>
      <option value="" disabled>Select loser</option>
      <option
        v-for="team in matchGroupTeams"
        :key="team._id"
        :value="team._id"
        :disabled="team._id === winnerId"
      >
        {{ team.teamName }}
      </option>
    </select>

    <label for="loserRounds">Loser's Rounds</label>
    <select id="loserRounds" v-model.number="loserRounds" required>
      <option :value="null" disabled>Select loser rounds</option>
      <option :value="0">0 rounds</option>
      <option :value="1">1 round</option>
      <option :value="2">2 rounds</option>
      <option :value="3">3 rounds</option>
      <option :value="4">4 rounds</option>
      <option :value="5">5 rounds</option>
      <option :value="6">6 rounds</option>
      <option :value="7">7 rounds</option>
    </select>

    <button
      class="primary-btn"
      type="submit"
      :disabled="matchSaving || matchGroupTeams.length < 2"
    >
      {{ matchSaving ? "SAVING MATCH..." : "SAVE MATCH RESULT" }}
    </button>
  </form>

  <p v-if="matchGroupTeams.length < 2" class="match-help">
    Assign at least two teams to this group before entering a match.
  </p>
</section>


<!-- SEASON 7 PLAYOFF SCHEDULE CARD -->
<section v-if="!registrationOpen && tournamentStarted && playoffBracket.unlocked" class="table-card playoff-schedule-card">
  <div class="playoff-schedule-head">
    <div class="playoff-schedule-heading">
      <span class="playoff-schedule-eyebrow">SEASON 7 · KNOCKOUT STAGE</span>
      <h2>Playoff Match Schedule</h2>
      <p>Set the date, time, map and coordinator for every playoff matchup.</p>
    </div>

    <div class="playoff-schedule-head-actions">
      <span class="playoff-schedule-count">
        <strong>{{ playoffSchedules.length }}</strong>
        {{ playoffSchedules.length === 1 ? "match" : "matches" }} scheduled
      </span>
      <button type="button" class="secondary-btn" @click="loadAdminPlayoffs">
        REFRESH BRACKET
      </button>
    </div>
  </div>

  <div class="playoff-schedule-body">
    <p v-if="playoffScheduleError" class="error-message">{{ playoffScheduleError }}</p>
    <p v-if="playoffScheduleMessage" class="success-message">{{ playoffScheduleMessage }}</p>

    <div class="playoff-schedule-layout">
      <form class="playoff-schedule-form" @submit.prevent="savePlayoffSchedule">
        <div class="playoff-field">
          <label for="playoffScheduleStage">Stage</label>
          <select
            id="playoffScheduleStage"
            v-model="playoffScheduleStage"
            :disabled="Boolean(playoffScheduleEditingId)"
            @change="resetPlayoffScheduleSelection"
          >
            <option value="eliminators">Eliminators (BO1)</option>
            <option value="semiFinals">Semi Finals (BO3)</option>
            <option value="finals">Finals (BO5)</option>
            <option value="grandFinal">Grand Final (BO7)</option>
          </select>
        </div>

        <div class="playoff-field">
          <label for="playoffScheduleMatch">Match</label>
          <select id="playoffScheduleMatch" v-model="playoffScheduleMatch" :disabled="Boolean(playoffScheduleEditingId)" required>
            <option value="" disabled>Select Match</option>
            <option
              v-for="match in playoffScheduleMatches"
              :key="match.match"
              :value="match.match"
            >
              {{ match.match }} - {{ match.team1 }} vs {{ match.team2 }}
            </option>
          </select>
          <p
            v-if="!playoffScheduleMatches.length"
            class="playoff-schedule-hint"
          >
            All matches in this stage are already scheduled. Use EDIT SCHEDULES
            to change one.
          </p>
        </div>

        <div class="playoff-field">
          <label for="playoffScheduleDate">Match Date</label>
          <input
            id="playoffScheduleDate"
            v-model="playoffScheduleDate"
            type="date"
            :min="playoffScheduleDateMin"
            required
          />
        </div>

        <div class="playoff-field playoff-field-wide">
  <label>Maps (BEST OF {{ playoffScheduleBestOf }})</label>

  <div
    v-for="gameNumber in playoffScheduleMapSlots"
    :key="gameNumber"
    class="playoff-map-row"
  >
    <label :for="'playoffMap' + gameNumber">
      Game {{ gameNumber }}
    </label>

    <select
      :id="'playoffMap' + gameNumber"
      v-model="playoffScheduleMaps[gameNumber - 1]"
      required
    >
      <option value="" disabled>Select Map</option>

      <option
        v-for="map in playoffMapOptions"
        :key="map"
        :value="map"
      >
        {{ map }}
      </option>
    </select>
  </div>
</div>

        <div class="playoff-field">
          <label for="playoffScheduleTime">Match Time</label>
          <input
            id="playoffScheduleTime"
            v-model="playoffScheduleTime"
            type="time"
            :min="playoffScheduleTimeMin"
            :class="{ 'is-conflict': Boolean(playoffScheduleConflict) }"
            required
          />
        </div>

        <p
          v-if="playoffScheduleConflict"
          class="error-message playoff-schedule-inline-error"
        >
          Another match is already scheduled at this date and time:
          {{
            playoffMatchLabel(
              playoffScheduleConflict.stage,
              playoffScheduleConflict.match
            )
          }}.
        </p>

        <div class="playoff-field playoff-field-wide">
          <label for="playoffScheduleAssignedTo">Assigned To</label>
          <input
            id="playoffScheduleAssignedTo"
            v-model.trim="playoffScheduleAssignedTo"
            type="text"
            placeholder="Enter admin / coordinator name"
            required
          />
        </div>

        <p v-if="playoffScheduleEditingId" class="playoff-schedule-hint">
          Editing the saved schedule for <strong>{{ playoffScheduleMatch }}</strong>.
          Save changes to update the date, time, map or coordinator.
        </p>

        <div class="playoff-schedule-actions">
          <button
            type="button"
            class="secondary-btn playoff-open-list-btn"
            @click="showPlayoffSchedules = true"
          >
            EDIT SCHEDULES
            <span v-if="playoffSchedules.length" class="playoff-btn-count">
              {{ playoffSchedules.length }}
            </span>
          </button>

          <button
            v-if="playoffScheduleEditingId"
            type="button"
            class="secondary-btn"
            @click="cancelPlayoffScheduleEdit"
          >
            CANCEL EDIT
          </button>

          <button
            type="submit"
            class="primary-btn playoff-submit-btn"
            :disabled="playoffScheduleSaving || !playoffScheduleCanSubmit"
          >
            {{
              playoffScheduleSaving
                ? "SAVING..."
                : playoffScheduleEditingId
                  ? "SAVE CHANGES"
                  : "SCHEDULE MATCH"
            }}
          </button>
        </div>
      </form>

      <aside
        class="playoff-schedule-preview"
        :class="{ 'is-empty': !playoffScheduleSelectedMatch }"
      >
        <template v-if="playoffScheduleSelectedMatch">
          <div class="playoff-preview-top">
            <span class="playoff-preview-stage">
              {{ playoffStageLabel(playoffScheduleStage) }}
            </span>
            <span class="playoff-preview-bo">
              BEST OF {{ playoffScheduleBestOf }}
            </span>
          </div>

          <div class="playoff-preview-matchup">
            <div class="playoff-preview-team">
              <img
                v-if="playoffScheduleSelectedMatch.team1Logo"
                :src="playoffScheduleSelectedMatch.team1Logo"
                alt=""
                class="playoff-preview-logo"
              />
              <span v-else class="playoff-preview-logo is-fallback">
                {{ playoffTeamInitials(playoffScheduleSelectedMatch.team1) }}
              </span>
              <span class="playoff-preview-name">
                {{ playoffScheduleSelectedMatch.team1 }}
              </span>
            </div>

            <span class="playoff-preview-vs">VS</span>

            <div class="playoff-preview-team">
              <img
                v-if="playoffScheduleSelectedMatch.team2Logo"
                :src="playoffScheduleSelectedMatch.team2Logo"
                alt=""
                class="playoff-preview-logo"
              />
              <span v-else class="playoff-preview-logo is-fallback">
                {{ playoffTeamInitials(playoffScheduleSelectedMatch.team2) }}
              </span>
              <span class="playoff-preview-name">
                {{ playoffScheduleSelectedMatch.team2 }}
              </span>
            </div>
          </div>

          <div class="playoff-preview-status">
            <span v-if="playoffScheduleExisting" class="is-scheduled">
              ● Scheduled
            </span>
            <span v-else class="is-pending">● Not scheduled</span>
            <span v-if="playoffScheduleExisting" class="playoff-preview-date">
              {{ formatPlayoffSchedule(playoffScheduleExisting.matchDate) }}
            </span>
            <div class="playoff-preview-map">
  <div
    v-for="(map, index) in playoffScheduleMaps"
    :key="index"
  >
    Game {{ index + 1 }}: {{ map || "Not selected" }}
  </div>
</div>
          </div>
        </template>

        <template v-else>
          <span class="playoff-preview-placeholder">⌁</span>
          <p>Select a stage and match to preview the matchup.</p>
        </template>
      </aside>
    </div>
  </div>

  <div
    v-if="showPlayoffSchedules"
    class="scheduled-matches-overlay"
    @click.self="showPlayoffSchedules = false"
  >
    <section
      class="scheduled-matches-panel playoff-schedules-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="playoffSchedulesTitle"
    >
      <div class="scheduled-matches-panel-header">
        <div class="scheduled-matches-title">
          <span class="scheduled-matches-eyebrow">PLAYOFF CONTROL</span>
          <h3 id="playoffSchedulesTitle">Playoff Match Schedules</h3>
          <p>Edit the date, time, map or coordinator of any saved playoff match.</p>
        </div>
        <button
          type="button"
          class="close-scheduled-matches-btn"
          @click="showPlayoffSchedules = false"
        >
          CLOSE
        </button>
      </div>

      <p v-if="playoffScheduleError" class="error-message">
        {{ playoffScheduleError }}
      </p>

      <div v-if="playoffSchedules.length === 0" class="scheduled-match-empty">
        No playoff matches scheduled yet.
      </div>

      <div v-else class="scheduled-match-list">
        <div
          v-for="schedule in sortedPlayoffSchedules"
          :key="schedule._id"
          class="scheduled-match-item playoff-schedule-item"
        >
          <div class="playoff-schedule-item-top">
            <span class="playoff-schedule-item-stage">
              {{ playoffStageLabel(schedule.stage) }}
            </span>
            <span class="playoff-schedule-item-id">{{ schedule.match }}</span>
          </div>

          <h4>{{ playoffMatchLabel(schedule.stage, schedule.match) }}</h4>

          <div class="playoff-schedule-item-meta">
            <span>🗓 {{ formatPlayoffSchedule(schedule.matchDate) }}</span>
            <span>👤 {{ schedule.assignedTo }}</span>
            <span v-if="schedule.maps && schedule.maps.length">
  🗺 {{ schedule.maps.join(" → ") }}
</span>
<span v-else-if="schedule.map">
  🗺 {{ schedule.map }}
</span>
          </div>

          <div class="scheduled-match-actions">
            <button
              type="button"
              class="edit-match-btn"
              @click="editPlayoffSchedule(schedule)"
            >
              EDIT
            </button>
            <button
              type="button"
              class="delete-match-btn"
              @click="deletePlayoffSchedule(schedule)"
            >
              DELETE
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</section>

<section v-if="!registrationOpen && tournamentStarted && playoffBracket.unlocked" class="table-card match-entry-card">
  <div class="table-heading">
    <div>
      <h2>Season 7 Playoff Result</h2>
      <p>Enter one game result at a time.</p>
    </div>
    <button type="button" class="secondary-btn" @click="loadAdminPlayoffs">
      REFRESH BRACKET
    </button>
  </div>

  <p v-if="playoffError" class="error-message">{{ playoffError }}</p>
  <p v-if="playoffMessage" class="success-message">{{ playoffMessage }}</p>

  <form class="match-form" @submit.prevent="savePlayoffResult">
    <label>Stage</label>
    <select v-model="playoffStage" @change="resetPlayoffSelection">
      <option value="eliminators">Eliminators (BO1)</option>
      <option value="semiFinals">Semi Finals (BO3)</option>
      <option value="finals">Finals (BO5)</option>
      <option value="grandFinal">Grand Final (BO7)</option>
    </select>

    <label>Match</label>
    <select v-model="playoffMatch" @change="resetPlayoffGameSelection">
      <option value="" disabled>Select Match</option>
      <option v-for="match in adminPlayoffMatches" :key="match.match" :value="match.match">
        {{ match.match }} - {{ match.team1 }} vs {{ match.team2 }}
      </option>
    </select>

    <p v-if="adminSelectedPlayoffMatch" class="match-help">
      Game {{ playoffNextGame }} / {{ playoffBestOf }}
    </p>

    <label>Winner</label>
    <select v-model="playoffWinnerId">
      <option value="" disabled>Select Winner</option>
      <option v-for="team in adminPlayoffTeams" :key="team._id" :value="String(team._id)">
        {{ team.teamName }}
      </option>
    </select>

    <label>Loser</label>
    <select v-model="playoffLoserId">
      <option value="" disabled>Select Loser</option>
      <option
        v-for="team in adminPlayoffTeams"
        :key="team._id"
        :value="String(team._id)"
        :disabled="String(team._id) === playoffWinnerId"
      >
        {{ team.teamName }}
      </option>
    </select>

    <label>Loser's Rounds</label>
    <select v-model.number="playoffLoserRounds">
      <option :value="null" disabled>Select Rounds</option>
      <option v-for="n in 8" :key="n" :value="n - 1">{{ n - 1 }}</option>
    </select>

    <button class="primary-btn" type="submit" :disabled="playoffSaving || !playoffCanSubmit">
      {{ playoffSaving ? "SAVING..." : "SAVE PLAYOFF RESULT" }}
    </button>
  </form>
</section>

<section v-if="!registrationOpen && tournamentStarted" class="table-card match-entry-card tie-breaker-card">
  <div class="table-heading">
    <div>
      <h2>Tie Breaker</h2>
      <p>Both teams lose 10 round points.</p>
    </div>
  </div>

  <p v-if="tieError" class="error-message">{{ tieError }}</p>

  <form class="match-form" @submit.prevent="saveTieBreaker">
    <label>Select Group</label>
    <select v-model="tieGroup" @change="resetTieSelection" required>
      <option value="A">Group A</option>
      <option value="B">Group B</option>
    </select>

    <label>First Team</label>
    <select v-model="tieTeam1" required>
      <option value="" disabled>Select team</option>
      <option v-for="team in tieGroupTeams" :key="team._id" :value="team._id">
        {{ team.teamName }}
      </option>
    </select>

    <label>Second Team</label>
    <select v-model="tieTeam2" required>
      <option value="" disabled>Select team</option>
      <option
        v-for="team in tieGroupTeams"
        :key="team._id"
        :value="team._id"
        :disabled="team._id === tieTeam1"
      >
        {{ team.teamName }}
      </option>
    </select>

    <button class="primary-btn" type="submit" :disabled="tieSaving">
      {{ tieSaving ? "SAVING..." : "SAVE TIE BREAKER" }}
    </button>

      <button
      class="undo-match-btn"
      type="button"
      :disabled="matchSaving"
      @click="openLatestEntries"
    >
      UNDO / DELETE LAST
    </button>
  </form>
</section>
</div>
      <section class="table-card">
        <div class="table-heading">
          <div>
            <h2>Registered Teams</h2>
          </div>

          <input
            v-model="searchQuery"
            class="search-input"
            type="search"
            placeholder="Search teams, UID, or contact..."
            aria-label="Search registrations"
          />
        </div>
<p v-if="registrationEditMessage" class="success-message">{{ registrationEditMessage }}</p>
<p v-if="groupError" class="error-message dashboard-error">
  {{ groupError }}
</p>
        <p v-if="dashboardError" class="error-message dashboard-error">
          {{ dashboardError }}
        </p>

        <div v-if="loadingRegistrations" class="empty-state">
          Loading registrations...
        </div>

        <div
          v-else-if="filteredRegistrations.length === 0"
          class="empty-state"
        >
          {{ searchQuery ? "No matching registrations found." : "No registrations found yet." }}
        </div>

        <div v-else class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>TEAM LOGO</th>
                <th>FREE FIRE UID</th>
                <th>FREE FIRE NAME</th>
                <th>TEAM NAME</th>
                <th>GROUP ASSIGNMENT</th>
                <th>CONTACT NUMBER</th>
                <th>REGISTERED AT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              <tr
                v-for="(registration, index) in filteredRegistrations"
                :key="registration._id || index"
              >
                <td>
                  <a
                    v-if="registration.teamLogo"
                    :href="registration.teamLogo"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open team logo"
                  >
                    <img
                      class="team-logo"
                      :src="registration.teamLogo"
                      :alt="registration.teamName + ' logo'"
                      loading="lazy"
                    />
                  </a>
                  <span v-else class="no-logo">No logo</span>
                </td>

                <td class="uid">{{ registration.ffUid }}</td>
                <td>{{ registration.ffName }}</td>
                <td class="team-name">{{ registration.teamName }}</td>
                <td>
  <select
    class="group-select"
    :value="registration.group || ''"
    :disabled="savingGroupId === registration._id || registrationOpen || tournamentStarted"
    :aria-label="'Assign group for ' + registration.teamName"
    @change="saveTeamGroup(registration, $event.target.value)"
  >
    <option value="">Unassigned</option>
    <option value="A">Group A</option>
    <option value="B">Group B</option>
  </select>

  <small
    v-if="savingGroupId === registration._id"
    class="group-saving"
  >
    Saving...
  </small>
</td>
                <td>{{ registration.contactNumber }}</td>
                <td>{{ formatDate(registration.registeredAt) }}</td>

                <td>
                  <div class="registration-actions">
                    <button
                      class="edit-registration-btn"
                      type="button"
                      @click="openRegistrationEdit(registration)"
                    >
                      EDIT
                    </button>
                    <button
                      class="delete-btn"
                      type="button"
                      :disabled="deletingId === registration._id"
                      @click="deleteRegistration(registration)"
                    >
                      {{ deletingId === registration._id ? "Deleting..." : "Delete" }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="table-footer">
          Showing {{ filteredRegistrations.length }} of
          {{ registrations.length }} registrations
        </div>
      </section>

      <p class="footer-note">
        BATTLE OF SNIPERS · SEASON 7 · ADMIN CONTROL CENTER
      </p>
    </main>

    <div
      v-if="editingRegistrationId"
      class="registration-edit-overlay"
      @click.self="closeRegistrationEdit"
    >
      <section
        class="registration-edit-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="registrationEditTitle"
      >
        <div class="registration-edit-header">
          <div>
            <span class="registration-edit-eyebrow">REGISTRATION CONTROL</span>
            <h3 id="registrationEditTitle">Edit Registration</h3>
            <p>Only the four fields below can be changed.</p>
          </div>
          <button
            type="button"
            class="registration-edit-close"
            @click="closeRegistrationEdit"
          >
            CLOSE
          </button>
        </div>

        <p v-if="registrationEditError" class="error-message">
          {{ registrationEditError }}
        </p>

        <form @submit.prevent="saveRegistrationEdits">
          <label for="editFfUid">Free Fire UID</label>
          <input
            id="editFfUid"
            v-model.trim="editRegistrationFfUid"
            type="text"
            inputmode="numeric"
            maxlength="20"
            required
          />

          <label for="editFfName">Free Fire Name</label>
          <input
            id="editFfName"
            v-model.trim="editRegistrationFfName"
            type="text"
            maxlength="40"
            required
          />

          <label for="editTeamName">Team Name</label>
          <input
            id="editTeamName"
            v-model.trim="editRegistrationTeamName"
            type="text"
            maxlength="60"
            required
          />

          <label for="editContactNumber">Contact Number</label>
          <input
            id="editContactNumber"
            v-model.trim="editRegistrationContact"
            type="text"
            inputmode="numeric"
            maxlength="10"
            required
          />

          <div class="registration-edit-actions">
            <button
              type="button"
              class="registration-edit-cancel"
              @click="closeRegistrationEdit"
            >
              CANCEL
            </button>
            <button
              type="submit"
              class="primary-btn"
              :disabled="savingRegistrationEdit"
            >
              {{ savingRegistrationEdit ? "SAVING..." : "SAVE CHANGES" }}
            </button>
          </div>
        </form>
      </section>
    </div>

    <!-- Latest entries (undo / permanent delete) — kept at root so it renders
         even while the tournament is running. -->
      <div v-if="latestEntriesOpen" class="scheduled-matches-overlay latest-entries-overlay" @click.self="closeLatestEntries">
        <section class="scheduled-matches-panel latest-entries-panel" role="dialog" aria-modal="true" aria-labelledby="latestEntriesTitle">
          <div class="scheduled-matches-panel-header">
            <div class="scheduled-matches-title">
              <span class="scheduled-matches-eyebrow">MATCH ENTRY</span>
              <h3 id="latestEntriesTitle">Latest Entries · Group {{ latestEntriesGroup }}</h3>
              <p>Deleting an entry removes it permanently and rolls its points back, so the score can be entered again.</p>
            </div>
            <button type="button" class="close-scheduled-matches-btn" @click="closeLatestEntries"> CLOSE </button>
          </div>

          <p v-if="latestEntriesError" class="error-message"> {{ latestEntriesError }} </p>

          <div v-if="latestEntriesLoading" class="scheduled-match-empty">
            Loading latest entries...
          </div>

          <div v-else-if="latestEntries.length === 0" class="scheduled-match-empty">
            No point entries recorded for Group {{ latestEntriesGroup }}.
          </div>

          <div v-else class="latest-entries-list">
            <div
              v-for="entry in latestEntries"
              :key="entry._id || entry.position"
              class="latest-entry-item"
            >
              <div class="latest-entry-main">
                <span
                  class="latest-entry-badge"
                  :class="entry.type === 'tieBreaker' ? 'is-tie' : 'is-match'"
                >
                  {{ entry.type === "tieBreaker" ? "TIE BREAKER" : "MATCH" }}
                </span>

                <div class="latest-entry-info">
                  <h4>
                    {{ entry.team1Name }}
                    {{ entry.type === "tieBreaker" ? "vs" : "beat" }}
                    {{ entry.team2Name }}
                  </h4>
                  <p v-if="entry.type === 'tieBreaker'">
                    Both teams lose 10 round points.
                  </p>
                  <p v-else>
                    {{ entry.team2Name }} took {{ entry.loserRounds }} round(s)
                    · {{ entry.team1RoundPoints }} RP to winner
                  </p>
                  <span class="latest-entry-meta">
                    Entry #{{ entry.position }} of {{ latestEntriesTotal }}
                  </span>
                </div>
              </div>

              <button
                type="button"
                class="delete-entry-btn"
                :disabled="!entry._id || !!deletingEntryId"
                @click="deleteLatestEntry(entry)"
              >
                {{ deletingEntryId === entry._id ? "DELETING..." : "DELETE" }}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
</template>

<script>
import adminLogo from "./images/img1.png";

const API_BASE_URL =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)
    ? "https://battle-of-snipers.onrender.com"
    : "https://battle-of-snipers.onrender.com";

export default {
  name: "TournamentAdmin",

  emits: ["close"],

  data() {
    return {
      adminLogo,
      username: "",
      password: "",
      token: "",
      isLoggedIn: false,
      loading: false,
      loadingRegistrations: false,
      errorMessage: "",
      dashboardError: "",
      registrations: [],
      searchQuery: "",
      deletingId: null,
      savingGroupId: null,
      editingRegistrationId: "",
      editRegistrationFfUid: "",
      editRegistrationFfName: "",
      editRegistrationTeamName: "",
      editRegistrationContact: "",
      savingRegistrationEdit: false,
      registrationEditError: "",
      registrationEditMessage: "",
      groupError: "",
      registrationOpen: false,
      tournamentStarted: false,
      groupAMatches: null,
      groupBMatches: null,
      matchesPerTeam: null,
      qualifiersPerGroup: null,
      settingsLoading: false,
      savingSettings: false,
      settingsError: "",
      settingsMessage: "",
      matchGroup: "A",
      winnerId: "",
      loserId: "",
      loserRounds: null,
      matchSaving: false,
      matchError: "",
      matchMessage: "",
      tieGroup: "A",
      tieTeam1: "",
      tieTeam2: "",
      tieSaving: false,
      tieError: "",
      tieMessage: "",
      playoffBracket: {
        unlocked: false,
        eliminators: [],
        semiFinals: [],
        finals: [],
        grandFinal: null
      },
      playoffLoading: false,
      playoffSaving: false,
      playoffError: "",
      playoffMessage: "",
      playoffStage: "eliminators",
      playoffMatch: "",
      playoffWinnerId: "",
      playoffLoserId: "",
      playoffLoserRounds: null,
      playoffSchedules: [],
      playoffScheduleStage: "eliminators",
      playoffScheduleMatch: "",
      playoffScheduleDate: "",
      playoffScheduleTime: "",
      playoffScheduleMaps: [],
      playoffScheduleAssignedTo: "",
      playoffScheduleEditingId: "",
      playoffScheduleSaving: false,
      playoffScheduleError: "",
      playoffScheduleMessage: "",
      showPlayoffSchedules: false,
      scheduleGroup: "A",
      scheduleTeam1: "",
      scheduleTeam2: "",
      scheduleDate: "",
      scheduleTime: "",
      scheduleAssignedTo: "",
      scheduleError: "",
      scheduleMessage: "",
      scheduleSaving: false,
      showScheduledMatches: false,
      scheduledMatchFilter: "all",
      scheduledMatchSearch: "",
      scheduledMatches: [],
      currentTime: Date.now(),
      scheduledMatchesTimer: null,
      editingScheduledMatchId: "",
      editScheduleDate: "",
      editScheduleTime: "",
      editScheduleGroup: "A",
      editScheduleTeam1: "",
      editScheduleTeam2: "",
      editScheduleAssignedTo: "",
      editingCompletedMatchId: "",
      savingCompletedEdit: false,
      latestEntriesOpen: false,
      latestEntriesGroup: "A",
      latestEntries: [],
      latestEntriesTotal: 0,
      latestEntriesLoading: false,
      latestEntriesError: "",
      deletingEntryId: ""
    };
  },

  computed: {
    logoCount() {
      return this.registrations.filter((item) => item.teamLogo).length;
    },

    filteredRegistrations() {
      const query = this.searchQuery.trim().toLowerCase();

      if (!query) {
        return this.registrations;
      }

      return this.registrations.filter((item) => {
        return [
          item.ffUid,
          item.ffName,
          item.teamName,
          item.contactNumber
        ].some((value) =>
          String(value || "").toLowerCase().includes(query)
        );
      });
    },

    publicModeLabel() {
      if (this.tournamentStarted) {
        return "Live Standings";
      }
      
      if (this.registrationOpen) {
        return "Registration Page";
      }
      return "Tournament Not Yet Started";
    },
    
    backButtonLabel() {
      if (this.registrationOpen) {
        return "Back to Registration";
      }
      
      if (this.tournamentStarted) {
        return "Back to Tournament";
      }
      
      return "Back";
    },

    matchGroupTeams() {
      return this.registrations.filter(
        registration => registration.group === this.matchGroup
      );
    },


playoffBestOf() {
  return {
    eliminators: 1,
    semiFinals: 3,
    finals: 5,
    grandFinal: 7
  }[this.playoffStage];
},

adminPlayoffMatches() {
  const matches = this.playoffBracket[this.playoffStage];

  if (this.playoffStage === "grandFinal") {
    return matches ? [matches] : [];
  }

  return Array.isArray(matches) ? matches : [];
},

adminSelectedPlayoffMatch() {
  return this.adminPlayoffMatches.find(
    item => item.match === this.playoffMatch
  ) || null;
},

adminPlayoffTeams() {
  const match = this.adminSelectedPlayoffMatch;
  if (!match) return [];

  return [match.team1Id, match.team2Id]
    .filter(Boolean)
    .map(id =>
      this.registrations.find(
        team => String(team._id) === String(id)
      )
    )
    .filter(Boolean);
},

playoffScheduleMatches() {
  const matches =
    this.playoffScheduleStage === "grandFinal"
      ? (this.playoffBracket.grandFinal ? [this.playoffBracket.grandFinal] : [])
      : (Array.isArray(this.playoffBracket[this.playoffScheduleStage])
          ? this.playoffBracket[this.playoffScheduleStage]
          : []);

  // Already scheduled matches are edited from the EDIT SCHEDULES panel,
  // so they should not be offered again in the "new schedule" dropdown.
  return matches.filter(match => {
    const existing = this.playoffSchedules.find(
      schedule =>
        schedule.stage === this.playoffScheduleStage &&
        schedule.match === match.match
    );

    if (!existing) return true;

    return Boolean(
      this.playoffScheduleEditingId &&
        String(existing._id) === String(this.playoffScheduleEditingId)
    );
  });
},

playoffScheduleBestOf() {
  return {
    eliminators: 1,
    semiFinals: 3,
    finals: 5,
    grandFinal: 7
  }[this.playoffScheduleStage] || 1;
},

playoffMapOptions() {
  return ["Bermuda", "Purgatory", "Kalahari", "Nexterra"];
},

playoffScheduleMapSlots() {
  return Array.from(
    { length: this.playoffScheduleBestOf },
    (_, index) => index + 1
  );
},

playoffScheduleSelectedMatch() {
  return (
    this.playoffScheduleMatches.find(
      item => item.match === this.playoffScheduleMatch
    ) || null
  );
},

playoffScheduleExisting() {
  return (
    this.playoffSchedules.find(
      schedule =>
        schedule.stage === this.playoffScheduleStage &&
        schedule.match === this.playoffScheduleMatch
    ) || null
  );
},

playoffScheduleCanSubmit() {
  return Boolean(
    this.playoffScheduleStage &&
    this.playoffScheduleMatch &&
    this.playoffScheduleDate &&
    this.playoffScheduleTime &&
    this.playoffScheduleMaps.length === this.playoffScheduleBestOf &&
    this.playoffScheduleMaps.every(map => this.playoffMapOptions.includes(map)) &&
    this.playoffScheduleAssignedTo.trim() &&
    !this.playoffScheduleConflict
  );
},

playoffScheduleDateMin() {
  return this.toDateInputValue(new Date());
},

playoffScheduleTimeMin() {
  if (this.playoffScheduleDate !== this.playoffScheduleDateMin) {
    return "";
  }

  const now = new Date();

  return this.toTimeInputValue(now);
},

playoffScheduleConflict() {
  if (!this.playoffScheduleDate || !this.playoffScheduleTime) {
    return null;
  }

  const selected = new Date(
    `${this.playoffScheduleDate}T${this.playoffScheduleTime}`
  );

  if (Number.isNaN(selected.getTime())) {
    return null;
  }

  const selectedMinute = Math.floor(selected.getTime() / 60000);

  return (
    this.playoffSchedules.find(schedule => {
      if (
        this.playoffScheduleEditingId &&
        String(schedule._id) === String(this.playoffScheduleEditingId)
      ) {
        return false;
      }

      // In create mode an existing schedule for the same match is updated,
      // so it should not count as a conflict with itself.
      if (
        !this.playoffScheduleEditingId &&
        schedule.stage === this.playoffScheduleStage &&
        schedule.match === this.playoffScheduleMatch
      ) {
        return false;
      }

      const when = new Date(schedule.matchDate);

      if (Number.isNaN(when.getTime())) {
        return false;
      }

      return Math.floor(when.getTime() / 60000) === selectedMinute;
    }) || null
  );
},

sortedPlayoffSchedules() {
  const stageOrder = {
    eliminators: 0,
    semiFinals: 1,
    finals: 2,
    grandFinal: 3
  };

  return [...this.playoffSchedules].sort((a, b) => {
    const stageDiff =
      (stageOrder[a.stage] ?? 9) - (stageOrder[b.stage] ?? 9);

    if (stageDiff) return stageDiff;

    return String(a.match).localeCompare(String(b.match), undefined, {
      numeric: true
    });
  });
},

playoffNextGame() {
  return (this.adminSelectedPlayoffMatch?.games?.length || 0) + 1;
},

playoffCanSubmit() {
  return !!(
    this.playoffBracket.unlocked &&
    this.adminPlayoffTeams.length === 2 &&
    this.playoffNextGame <= this.playoffBestOf &&
    this.playoffWinnerId &&
    this.playoffLoserId &&
    this.playoffWinnerId !== this.playoffLoserId &&
    this.playoffLoserRounds !== null
  );
},

    tieGroupTeams() {
  return this.registrations.filter(
    registration => registration.group === this.tieGroup
  );
},

scheduleGroupTeams() {
  return this.registrations.filter(
    registration => registration.group === this.scheduleGroup
  );
},

editScheduleGroupTeams() {
  return this.registrations.filter(
    registration => registration.group === this.editScheduleGroup
  );
},

    groupATeamCount() {
  return this.registrations.filter(
    registration => registration.group === "A"
  ).length;
},

groupBTeamCount() {
  return this.registrations.filter(
    registration => registration.group === "B"
  ).length;
},

groupAMatchOptions() {
  const teams = this.groupATeamCount;
  if (teams < 2) return [];

  return [teams - 1, 2 * (teams - 1)];
},

groupBMatchOptions() {
  const teams = this.groupBTeamCount;
  if (teams < 2) return [];

  return [teams - 1, 2 * (teams - 1)];
},

qualifierOptions() {
  if (
    this.groupATeamCount < 1 ||
    this.groupATeamCount !== this.groupBTeamCount
  ) {
    return [];
  }

  return Array.from(
    { length: this.groupATeamCount },
    (_, index) => index + 1
  );
}, 
filteredScheduledMatches() {
  const now = this.currentTime;
  const search = this.scheduledMatchSearch.trim().toLowerCase();

  let matches = this.scheduledMatches;

  if (this.scheduledMatchFilter === "upcoming") {
    matches = matches.filter(
      match => new Date(match.matchDate).getTime() > now
    );
  }

  if (this.scheduledMatchFilter === "completed") {
    matches = matches.filter(
      match => new Date(match.matchDate).getTime() <= now
    );
  }

  if (search) {
    matches = matches.filter(match =>
      (match.team1Name || "").toLowerCase().includes(search) ||
      (match.team2Name || "").toLowerCase().includes(search)
    );
  }

  return matches;
}
  },

  mounted() {
  this.scheduledMatchesTimer = setInterval(() => {
    this.currentTime = Date.now();
  }, 1000);
},

beforeUnmount() {
  clearInterval(this.scheduledMatchesTimer);
},

  methods: {
    async readJsonResponse(response) {
      const text = await response.text();

      if (!text) return {};

      try {
        return JSON.parse(text);
      } catch (error) {
        throw new Error(
          `The server returned an unexpected response (HTTP ${response.status}). ` +
            "Please make sure the latest backend is running or has been deployed."
        );
      }
    },

    isScheduleOpponentDisabled(opponentId) {
  if (String(opponentId) === String(this.scheduleTeam1)) {
    return true;
  }

  if (!this.scheduleTeam1) {
    return false;
  }

  const teamCount = this.scheduleGroupTeams.length;

  const maxMatches =
    this.scheduleGroup === "A"
      ? this.groupAMatches
      : this.groupBMatches;

  if (!maxMatches || teamCount < 2) {
    return false;
  }

  const maxPairMatches =
    maxMatches === teamCount - 1 ? 1 :
    maxMatches === 2 * (teamCount - 1) ? 2 : 0;

  if (!maxPairMatches) {
    return false;
  }

  const existingMatches = this.scheduledMatches.filter(match => {
    if (match.group !== this.scheduleGroup) {
      return false;
    }

    return (
      (
        String(match.team1Id) === String(this.scheduleTeam1) &&
        String(match.team2Id) === String(opponentId)
      ) ||
      (
        String(match.team1Id) === String(opponentId) &&
        String(match.team2Id) === String(this.scheduleTeam1)
      )
    );
  });

  return existingMatches.length >= maxPairMatches;
},
isEditOpponentDisabled(opponentId) {
  if (String(opponentId) === String(this.editScheduleTeam1)) {
    return true;
  }

  if (!this.editScheduleTeam1) {
    return false;
  }

  const teamCount = this.editScheduleGroupTeams.length;

  const maxMatches =
    this.editScheduleGroup === "A"
      ? this.groupAMatches
      : this.groupBMatches;

  if (!maxMatches || teamCount < 2) {
    return false;
  }

  const maxPairMatches =
    maxMatches === teamCount - 1 ? 1 :
    maxMatches === 2 * (teamCount - 1) ? 2 : 0;

  if (!maxPairMatches) {
    return false;
  }

  const existingMatches = this.scheduledMatches.filter(match => {
    if (match.group !== this.editScheduleGroup) {
      return false;
    }

    // Exclude the match currently being edited
    if (
      String(match._id) ===
      String(this.editingScheduledMatchId || this.editingCompletedMatchId)
    ) {
      return false;
    }

    return (
      (
        String(match.team1Id) === String(this.editScheduleTeam1) &&
        String(match.team2Id) === String(opponentId)
      ) ||
      (
        String(match.team1Id) === String(opponentId) &&
        String(match.team2Id) === String(this.editScheduleTeam1)
      )
    );
  });

  return existingMatches.length >= maxPairMatches;
},

    resetScheduleTeams() {
      this.scheduleTeam1 = "";
      this.scheduleTeam2 = "";
    },
    
    editScheduledMatch(match) {
  // Completed matches can only have their teams corrected.
  if (new Date(match.matchDate).getTime() <= this.currentTime) {
    this.editingScheduledMatchId = "";
    this.editScheduleDate = "";
    this.editScheduleTime = "";
    this.editScheduleAssignedTo = "";
    this.editingCompletedMatchId = match._id;
    this.editScheduleGroup = match.group;
    this.editScheduleTeam1 = match.team1Id;
    this.editScheduleTeam2 = match.team2Id;
    return;
  }

  this.editingCompletedMatchId = "";

  const matchDate = new Date(match.matchDate);

  this.editingScheduledMatchId = match._id;
  this.editScheduleGroup = match.group;
  this.editScheduleTeam1 = match.team1Id;
  this.editScheduleTeam2 = match.team2Id;
  this.editScheduleAssignedTo = match.assignedTo || "";
  this.editScheduleDate = [
    matchDate.getFullYear(),
    String(matchDate.getMonth() + 1).padStart(2, "0"),
    String(matchDate.getDate()).padStart(2, "0")
  ].join("-");

  this.editScheduleTime = [
    String(matchDate.getHours()).padStart(2, "0"),
    String(matchDate.getMinutes()).padStart(2, "0")
  ].join(":");
},

async saveScheduledMatchEdits() {
  if (!this.editingScheduledMatchId) {
    alert("Please select a match to edit.");
    return;
  }

  if (
    !this.editScheduleTeam1 ||
    !this.editScheduleTeam2 ||
    this.editScheduleTeam1 === this.editScheduleTeam2
  ) {
    alert("Please select two different teams.");
    return;
  }

  if (!this.editScheduleDate || !this.editScheduleTime) {
    alert("Please select the match date and time.");
    return;
  }

  if (!this.editScheduleAssignedTo.trim()) {
    alert("Please enter the assigned person's name.");
    return;
  }

  const matchDateTime = new Date(
    `${this.editScheduleDate}T${this.editScheduleTime}`
  );

  if (
    Number.isNaN(matchDateTime.getTime()) ||
    matchDateTime.getTime() <= Date.now()
  ) {
    alert("Please select a future date and time.");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/scheduled-matches/${this.editingScheduledMatchId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          group: this.editScheduleGroup,
          team1Id: this.editScheduleTeam1,
          team2Id: this.editScheduleTeam2,
          matchDate: matchDateTime.toISOString(),
          assignedTo: this.editScheduleAssignedTo.trim()
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      alert(data.message || "Could not update the scheduled match.");
      return;
    }

    alert("Scheduled match updated successfully.");

    this.editingScheduledMatchId = "";
    this.editScheduleDate = "";
    this.editScheduleTime = "";
    this.editScheduleGroup = "A";
    this.editScheduleTeam1 = "";
    this.editScheduleTeam2 = "";
    this.editScheduleAssignedTo = "";

    await this.loadScheduledMatches();
  } catch (error) {
    console.error("Updating scheduled match failed:", error);
    alert("Could not update the scheduled match. Please try again.");
  }
},

closeCompletedMatchEdit() {
  this.editingCompletedMatchId = "";
  this.editScheduleGroup = "A";
  this.editScheduleTeam1 = "";
  this.editScheduleTeam2 = "";
},

async saveCompletedMatchEdits() {
  if (!this.editingCompletedMatchId) {
    alert("Please select a match to edit.");
    return;
  }

  if (
    !this.editScheduleTeam1 ||
    !this.editScheduleTeam2 ||
    this.editScheduleTeam1 === this.editScheduleTeam2
  ) {
    alert("Please select two different teams.");
    return;
  }

  this.savingCompletedEdit = true;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/scheduled-matches/${this.editingCompletedMatchId}/teams`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          group: this.editScheduleGroup,
          team1Id: this.editScheduleTeam1,
          team2Id: this.editScheduleTeam2
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      alert(data.message || "Could not update the match teams.");
      return;
    }

    alert("Match teams updated successfully.");

    this.closeCompletedMatchEdit();
    await this.loadScheduledMatches();
    await this.loadRegistrations();
  } catch (error) {
    console.error("Updating match teams failed:", error);
    alert("Could not update the match teams. Please try again.");
  } finally {
    this.savingCompletedEdit = false;
  }
},

async deleteScheduledMatch(match) {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${match.team1Name} vs ${match.team2Name}"?\n\nThis action cannot be undone.`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/scheduled-matches/${match._id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + this.token
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      alert(data.message || "Could not delete the match.");
      return;
    }

    // Close edit form if the deleted match was being edited
    if (this.editingScheduledMatchId === match._id) {
      this.editingScheduledMatchId = "";
    }

    alert("Match deleted successfully.");

    // Reload matches from the database
    await this.loadScheduledMatches();
  } catch (error) {
    console.error("Deleting scheduled match failed:", error);
    alert("Could not delete the match. Please try again.");
  }
},

    async loadScheduledMatches() {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/scheduled-matches`,
      {
        method: "GET",
        headers: {
          Authorization: "Bearer " + this.token
        },
        cache: "no-store"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      alert(data.message || "Could not load scheduled matches.");
      return;
    }

    this.scheduledMatches = data.scheduledMatches || [];
  } catch (error) {
    console.error("Loading scheduled matches failed:", error);
    alert("Could not load scheduled matches. Please try again.");
  }
},

    async scheduleMatch() {
      this.scheduleError = "";
      this.scheduleMessage = "";
      
      if (this.scheduleSaving) return;
      if (!this.scheduleTeam1 || !this.scheduleTeam2) {
        this.scheduleError = "Please select both teams.";
        return;
      }
      
      if (this.scheduleTeam1 === this.scheduleTeam2) {
        this.scheduleError = "Team 1 and Team 2 must be different.";
        return;
      }
      
      const team1 = this.scheduleGroupTeams.find(
        team => team._id === this.scheduleTeam1
      );
      
      const team2 = this.scheduleGroupTeams.find(
        team => team._id === this.scheduleTeam2
      );
      
      if (!team1 || !team2) {
        this.scheduleError =  "Selected teams are invalid. Please select them again.";
        return;
      }

  if (!this.scheduleDate || !this.scheduleTime) {
    this.scheduleError = "Please select the match date and time.";
    return;
  }

  const matchDateTime = new Date(
    `${this.scheduleDate}T${this.scheduleTime}`
  );

  if (
    Number.isNaN(matchDateTime.getTime()) ||
    matchDateTime <= new Date()
  ) {
    this.scheduleError = "Please select a future date and time.";
    return;
  }

  if (!this.scheduleAssignedTo.trim()) {
    this.scheduleError = "Please enter the assigned person's name.";
    return;
  }

  
this.scheduleSaving = true;

try {
  const response = await fetch(
    `${API_BASE_URL}/api/admin/scheduled-matches`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + this.token
      },
      body: JSON.stringify({
        group: this.scheduleGroup,
        team1Id: team1._id,
        team2Id: team2._id,
        matchDate: matchDateTime.toISOString(),
        assignedTo: this.scheduleAssignedTo.trim()
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Could not schedule the match."
    );
  }

  this.scheduleMessage =
    data.message || "Match scheduled successfully.";

  await this.loadScheduledMatches();  
  // Reset the form after a successful save.
  this.scheduleTeam1 = "";
  this.scheduleTeam2 = "";
  this.scheduleDate = "";
  this.scheduleTime = "";
  this.scheduleAssignedTo = "";

} catch (error) {
  this.scheduleError =
    error.message || "Unable to schedule the match.";
} finally {
  this.scheduleSaving = false;
}

},

    async login() {
      this.errorMessage = "";
      this.loading = true;

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/admin/login`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              username: this.username,
              password: this.password
            })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Login failed.");
        }

        this.token = data.token;
        this.password = "";
        this.isLoggedIn = true;

        await this.loadRegistrations();
        await this.loadTournamentMode();
        await this.loadScheduledMatches();
      } catch (error) {
        this.errorMessage =
          error.message || "Unable to connect to the server.";
      } finally {
        this.loading = false;
      }
    },

    async loadRegistrations() {
      this.loadingRegistrations = true;
      this.dashboardError = "";

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/admin/registrations`,
          {
            headers: {
              Authorization: "Bearer " + this.token
            }
          }
        );

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            this.logout();
            this.errorMessage =
              data.message || "Please log in again.";
            return;
          }

          throw new Error(
            data.message || "Could not load registrations."
          );
        }

        this.registrations = data.registrations || [];
        await this.loadAdminPlayoffs();
      } catch (error) {
        this.dashboardError =
          error.message || "Unable to load registrations.";
      } finally {
        this.loadingRegistrations = false;
      }
    },

async loadTournamentMode() {
  this.settingsLoading = true;
  this.settingsError = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/tournament-mode`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Could not load tournament mode.");
    }

this.registrationOpen = data.registrationOpen;
this.tournamentStarted = data.tournamentStarted;

this.groupAMatches = data.groupAMatches ?? null;
this.groupBMatches = data.groupBMatches ?? null;

this.matchesPerTeam =
  data.groupAMatches === data.groupBMatches
    ? data.groupAMatches
    : null;

this.qualifiersPerGroup = data.qualifiersPerGroup ?? null;

  } catch (error) {
    this.settingsError =
      error.message || "Could not load tournament settings.";
  } finally {
    this.settingsLoading = false;
  }
},

async setTournamentMode(mode) {
  if (this.savingSettings || this.settingsLoading) return;

  let registrationOpen = this.registrationOpen;
  let tournamentStarted = this.tournamentStarted;

  if (mode === "registration") {
    registrationOpen = !this.registrationOpen;
    tournamentStarted = false;
  } else if (mode === "started") {
    tournamentStarted = !this.tournamentStarted;
    registrationOpen = false;
  }

  this.savingSettings = true;
  this.settingsError = "";
  this.settingsMessage = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/tournament-mode`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          registrationOpen,
          tournamentStarted
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not update tournament mode.");
    }

    this.registrationOpen = data.registrationOpen;
    this.tournamentStarted = data.tournamentStarted;
    this.settingsMessage = "Tournament mode updated successfully.";
  } catch (error) {
    this.settingsError =
      error.message || "Could not save tournament settings.";
  } finally {
    this.savingSettings = false;
  }
},

async saveMatchSettings() {
  if (this.savingSettings || this.settingsLoading) return;
  
const teamCount = this.groupATeamCount;

if (
  teamCount < 2 ||
  teamCount !== this.groupBTeamCount
) {
  this.settingsError =
    "Both groups must have an equal number of at least 2 teams.";
  return;
}

if (
  this.matchesPerTeam !== null &&
  this.matchesPerTeam !== teamCount - 1 &&
  this.matchesPerTeam !== 2 * (teamCount - 1)
) {
  this.settingsError =
    `Select ${teamCount - 1} or ${2 * (teamCount - 1)} matches per team.`;
  return;
}

  this.savingSettings = true;
  this.settingsError = "";
  this.settingsMessage = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/tournament-mode`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          registrationOpen: this.registrationOpen,
          tournamentStarted: this.tournamentStarted,
          groupAMatches: this.matchesPerTeam,
          groupBMatches: this.matchesPerTeam,
          qualifiersPerGroup: this.qualifiersPerGroup
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(
        data.message || "Could not save match settings."
      );
    }

    
this.groupAMatches = data.groupAMatches ?? null;
this.groupBMatches = data.groupBMatches ?? null;

this.matchesPerTeam =
  data.groupAMatches === data.groupBMatches
    ? data.groupAMatches
    : null;

this.qualifiersPerGroup = data.qualifiersPerGroup ?? null;

    this.settingsMessage = "Match settings saved successfully.";
  } catch (error) {
    this.settingsError =
      error.message || "Could not save match settings.";
  } finally {
    this.savingSettings = false;
  }
},

async saveTeamGroup(registration, selectedGroup) {
  if (this.savingGroupId) return;

  this.savingGroupId = registration._id;
  this.groupError = "";
  this.dashboardError = "";

  const previousGroup = registration.group || null;
  const group = selectedGroup === "" ? null : selectedGroup;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/registrations/${encodeURIComponent(registration._id)}/group`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({ group })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not save team group.");
    }

    registration.group = data.registration.group;
    this.settingsMessage =
      `${registration.teamName} assigned to ${
        registration.group ? "Group " + registration.group : "Unassigned"
      }.`;
  } catch (error) {
    registration.group = previousGroup;
    this.groupError = error.message || "Could not save team group.";
  } finally {
    this.savingGroupId = null;
  }
},

openRegistrationEdit(registration) {
  this.editingRegistrationId = registration._id;
  this.editRegistrationFfUid = registration.ffUid || "";
  this.editRegistrationFfName = registration.ffName || "";
  this.editRegistrationTeamName = registration.teamName || "";
  this.editRegistrationContact = registration.contactNumber || "";
  this.registrationEditError = "";
  this.registrationEditMessage = "";
},

closeRegistrationEdit() {
  this.editingRegistrationId = "";
  this.editRegistrationFfUid = "";
  this.editRegistrationFfName = "";
  this.editRegistrationTeamName = "";
  this.editRegistrationContact = "";
  this.savingRegistrationEdit = false;
  this.registrationEditError = "";
},

async saveRegistrationEdits() {
  if (this.savingRegistrationEdit || !this.editingRegistrationId) return;

  const ffUid = this.editRegistrationFfUid.trim();
  const ffName = this.editRegistrationFfName.trim();
  const teamName = this.editRegistrationTeamName.trim();
  const contactNumber = this.editRegistrationContact.trim();

  if (!ffUid || !ffName || !teamName || !contactNumber) {
    this.registrationEditError = "All four fields are required.";
    return;
  }

  if (!/^[0-9]+$/.test(ffUid)) {
    this.registrationEditError = "FF UID must contain numbers only.";
    return;
  }

  if (!/^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(teamName)) {
    this.registrationEditError =
      "Team Name can contain letters, numbers, and single spaces only.";
    return;
  }

  if (!/^[0-9]{10}$/.test(contactNumber)) {
    this.registrationEditError =
      "Contact / WhatsApp Number must be exactly 10 digits.";
    return;
  }

  this.savingRegistrationEdit = true;
  this.registrationEditError = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/registrations/${encodeURIComponent(this.editingRegistrationId)}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({ ffUid, ffName, teamName, contactNumber })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        this.closeRegistrationEdit();
        return;
      }

      throw new Error(data.message || "Could not update registration.");
    }

    const index = this.registrations.findIndex(
      item => String(item._id) === String(this.editingRegistrationId)
    );

    if (index !== -1) {
      this.registrations[index] = {
        ...this.registrations[index],
        ...data.registration
      };
    }

    this.registrationEditMessage =
      `${data.registration.teamName} details updated successfully.`;
    this.closeRegistrationEdit();
  } catch (error) {
    this.registrationEditError =
      error.message || "Could not update registration.";
  } finally {
    this.savingRegistrationEdit = false;
  }
},


resetMatchSelection() {
  this.winnerId = "";
  this.loserId = "";
  this.loserRounds = null;
  this.matchError = "";
  this.matchMessage = "";
},


async loadAdminPlayoffs() {
  this.playoffLoading = true;
  this.playoffError = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/season7/playoffs`,
      { cache: "no-store" }
    );

    const data = await this.readJsonResponse(response);

    if (!response.ok) {
      throw new Error(data.message || "Could not load playoffs.");
    }

    this.playoffBracket = data;
    this.playoffSchedules = Array.isArray(data.schedules)
      ? data.schedules
      : [];
  } catch (error) {
    this.playoffError = error.message;
  } finally {
    this.playoffLoading = false;
  }
},

resetPlayoffSelection() {
  this.playoffMatch = "";
  this.resetPlayoffGameSelection();
},

resetPlayoffGameSelection() {
  this.playoffWinnerId = "";
  this.playoffLoserId = "";
  this.playoffLoserRounds = null;
  this.playoffError = "";
  this.playoffMessage = "";
},

resetPlayoffScheduleSelection() {
  this.playoffScheduleMatch = "";
  this.playoffScheduleMaps = [];
  this.playoffScheduleEditingId = "";
  this.playoffScheduleError = "";
  this.playoffScheduleMessage = "";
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

playoffStageLabel(stage) {
  return {
    eliminators: "Eliminators",
    semiFinals: "Semi Finals",
    finals: "Finals",
    grandFinal: "Grand Final"
  }[stage] || stage;
},

playoffMatchLabel(stage, match) {
  const source =
    stage === "grandFinal"
      ? (this.playoffBracket.grandFinal ? [this.playoffBracket.grandFinal] : [])
      : (this.playoffBracket[stage] || []);

  const item = source.find(entry => entry.match === match);

  return item ? `${item.team1} vs ${item.team2}` : match;
},

formatPlayoffSchedule(value) {
  if (!value) return "";

  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
},

toDateInputValue(date) {
  const pad = number => String(number).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
},

toTimeInputValue(date) {
  const pad = number => String(number).padStart(2, "0");

  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
},

editPlayoffSchedule(schedule) {
  const date = new Date(schedule.matchDate);
  this.playoffScheduleStage = schedule.stage;
  this.playoffScheduleMatch = schedule.match;
  this.playoffScheduleDate = this.toDateInputValue(date);
  this.playoffScheduleTime = this.toTimeInputValue(date);
  this.playoffScheduleMaps = Array.isArray(schedule.maps) ? [...schedule.maps] : schedule.map ? [schedule.map] : [];
  this.playoffScheduleAssignedTo = schedule.assignedTo || "";
  this.playoffScheduleEditingId = String(schedule._id);
  this.showPlayoffSchedules = false;
  this.playoffScheduleError = "";
  this.playoffScheduleMessage = "";
},

cancelPlayoffScheduleEdit() {
  this.playoffScheduleEditingId = "";
  this.playoffScheduleDate = "";
  this.playoffScheduleTime = "";
  this.playoffScheduleMaps = [];
  this.playoffScheduleAssignedTo = "";
  this.playoffScheduleError = "";
  this.playoffScheduleMessage = "";
},

async savePlayoffSchedule() {
  if (this.playoffScheduleSaving) return;

  this.playoffScheduleError = "";
  this.playoffScheduleMessage = "";

  if (!this.playoffScheduleMatch) {
    this.playoffScheduleError = "Please select a playoff match.";
    return;
  }

  if (!this.playoffScheduleDate || !this.playoffScheduleTime) {
    this.playoffScheduleError = "Please select the match date and time.";
    return;
  }

  if (!this.playoffScheduleAssignedTo.trim()) {
    this.playoffScheduleError = "Please enter the assigned person's name.";
    return;
  }

  if (this.playoffScheduleMaps.length !== this.playoffScheduleBestOf || !this.playoffScheduleMaps.every(map => this.playoffMapOptions.includes(map))) {
    this.playoffScheduleError = "Please select a map for every game.";
    return;
  }

  if (this.playoffScheduleConflict) {
    this.playoffScheduleError =
      "Another match is already scheduled at this date and time: " +
      this.playoffMatchLabel(
        this.playoffScheduleConflict.stage,
        this.playoffScheduleConflict.match
      ) +
      ".";
    return;
  }

  const matchDateTime = new Date(
    `${this.playoffScheduleDate}T${this.playoffScheduleTime}`
  );

  if (
    Number.isNaN(matchDateTime.getTime()) ||
    matchDateTime.getTime() <= Date.now()
  ) {
    this.playoffScheduleError = "Please select a future date and time.";
    return;
  }

  this.playoffScheduleSaving = true;

  try {
    const editingId = this.playoffScheduleEditingId;
    const url = editingId
      ? `${API_BASE_URL}/api/admin/season7/playoffs/schedule/${editingId}`
      : `${API_BASE_URL}/api/admin/season7/playoffs/schedule`;

    const payload = editingId
      ? {
          matchDate: matchDateTime.toISOString(),
          maps: this.playoffScheduleMaps,
          assignedTo: this.playoffScheduleAssignedTo.trim()
        }
      : {
          stage: this.playoffScheduleStage,
          match: this.playoffScheduleMatch,
          matchDate: matchDateTime.toISOString(),
          maps: this.playoffScheduleMaps,
          assignedTo: this.playoffScheduleAssignedTo.trim()
        };

    const response = await fetch(url, {
      method: editingId ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + this.token
      },
      body: JSON.stringify(payload)
    });

    const data = await this.readJsonResponse(response);

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not save the playoff schedule.");
    }

    this.playoffScheduleMessage =
      data.message || "Playoff schedule saved successfully.";

    this.playoffScheduleEditingId = "";
    this.playoffScheduleMatch = "";
    this.playoffScheduleDate = "";
    this.playoffScheduleTime = "";
    this.playoffScheduleMaps = [];
    this.playoffScheduleAssignedTo = "";

    await this.loadAdminPlayoffs();
  } catch (error) {
    this.playoffScheduleError = error.message;
  } finally {
    this.playoffScheduleSaving = false;
  }
},

async deletePlayoffSchedule(schedule) {
  if (
    !window.confirm(
      `Delete the ${schedule.match} playoff schedule?`
    )
  ) {
    return;
  }

  this.playoffScheduleError = "";
  this.playoffScheduleMessage = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/season7/playoffs/schedule/${schedule._id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + this.token
        }
      }
    );

    const data = await this.readJsonResponse(response);

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not delete the playoff schedule.");
    }

    if (String(this.playoffScheduleEditingId) === String(schedule._id)) {
      this.cancelPlayoffScheduleEdit();
    }

    this.playoffScheduleMessage =
      data.message || "Playoff schedule deleted successfully.";

    await this.loadAdminPlayoffs();
  } catch (error) {
    this.playoffScheduleError = error.message;
  }
},

async savePlayoffResult() {
  if (this.playoffSaving || !this.playoffCanSubmit) return;

  this.playoffSaving = true;
  this.playoffError = "";
  this.playoffMessage = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/season7/playoffs/result`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          stage: this.playoffStage,
          match: this.playoffMatch,
          gameNumber: this.playoffNextGame,
          winnerId: this.playoffWinnerId,
          loserId: this.playoffLoserId,
          loserRounds: this.playoffLoserRounds
        })
      }
    );

    const data = await this.readJsonResponse(response);

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not save result.");
    }

    this.playoffMessage = data.message || "Result saved successfully.";

    this.resetPlayoffGameSelection();
    await this.loadAdminPlayoffs();

  } catch (error) {
    this.playoffError = error.message;
  } finally {
    this.playoffSaving = false;
  }
},

async saveMatch() {
  if (this.matchSaving) return;

  if (!this.winnerId || !this.loserId ||
      this.winnerId === this.loserId) {
    this.matchError = "Select two different teams.";
    return;
  }

  if (
  this.loserRounds === null ||
  this.loserRounds === undefined ||
  !Number.isInteger(this.loserRounds) ||
  this.loserRounds < 0 ||
  this.loserRounds > 7
) {
  this.matchError = "Please select the loser's rounds.";
  return;
}

  this.matchSaving = true;
  this.matchError = "";
  this.matchMessage = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/standings/match`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          group: this.matchGroup,
          winnerId: this.winnerId,
          loserId: this.loserId,
          loserRounds: this.loserRounds
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not save match.");
    }

    this.matchMessage = data.message || "Match saved successfully.";
    this.winnerId = "";
    this.loserId = "";
    this.loserRounds = null;
    await this.loadAdminPlayoffs();
  } catch (error) {
    this.matchError = error.message || "Could not save match.";
  } finally {
    this.matchSaving = false;
  }
},


resetTieSelection() {
  this.tieTeam1 = "";
  this.tieTeam2 = "";
  this.tieError = "";
  this.tieMessage = "";
},

async saveTieBreaker() {
  if (this.tieSaving) return;

  if (
    !this.tieTeam1 ||
    !this.tieTeam2 ||
    this.tieTeam1 === this.tieTeam2
  ) {
    this.tieError = "Select two different teams.";
    return;
  }

  this.tieSaving = true;
  this.tieError = "";
  this.tieMessage = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/standings/tie-breaker`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + this.token
        },
        body: JSON.stringify({
          group: this.tieGroup,
          team1Id: this.tieTeam1,
          team2Id: this.tieTeam2
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Could not save tie breaker."
      );
    }

    this.tieMessage =
      data.message || "Tie breaker saved successfully.";

    this.tieTeam1 = "";
    this.tieTeam2 = "";
  } catch (error) {
    this.tieError = error.message;
  } finally {
    this.tieSaving = false;
  }
},

openLatestEntries() {
  if (this.matchSaving) return;

  this.latestEntriesGroup = this.matchGroup;
  this.latestEntriesOpen = true;
  this.latestEntriesError = "";
  this.loadLatestEntries();
},

closeLatestEntries() {
  this.latestEntriesOpen = false;
  this.latestEntries = [];
  this.latestEntriesTotal = 0;
  this.latestEntriesError = "";
  this.deletingEntryId = "";
},

async loadLatestEntries() {
  this.latestEntriesLoading = true;
  this.latestEntriesError = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/standings/${this.latestEntriesGroup}/history?limit=20`,
      {
        headers: {
          Authorization: "Bearer " + this.token
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.closeLatestEntries();
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not load the latest entries.");
    }

    this.latestEntries = data.entries || [];
    this.latestEntriesTotal = data.total || 0;
    await this.loadAdminPlayoffs();
  } catch (error) {
    this.latestEntriesError =
      error.message || "Could not load the latest entries.";
  } finally {
    this.latestEntriesLoading = false;
  }
},

async deleteLatestEntry(entry) {
  if (!entry || !entry._id || this.deletingEntryId) return;

  const label =
    entry.type === "tieBreaker"
      ? `${entry.team1Name} vs ${entry.team2Name}`
      : `${entry.team1Name} beat ${entry.team2Name}`;

  const confirmed = window.confirm(
    `Permanently delete entry #${entry.position} (${label})?\n\n` +
      "Its points will be rolled back so the score can be entered again."
  );

  if (!confirmed) return;

  this.deletingEntryId = entry._id;
  this.latestEntriesError = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/standings/${this.latestEntriesGroup}/history/${entry._id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + this.token
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.closeLatestEntries();
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Could not delete the entry.");
    }

    this.matchMessage = data.message || "Entry deleted.";
    await this.loadLatestEntries();
  } catch (error) {
    this.latestEntriesError =
      error.message || "Could not delete the entry.";
  } finally {
    this.deletingEntryId = "";
  }
},

async deleteRegistration(registration) {
  const confirmed = window.confirm(
    `Permanently delete "${registration.teamName}"?\n\nThis will delete the registration from MongoDB and its team logo from Cloudinary.`
  );

  if (!confirmed) return;

  this.deletingId = registration._id;
  this.dashboardError = "";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/registrations/${encodeURIComponent(registration._id)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + this.token
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        this.logout();
        this.errorMessage = data.message || "Please log in again.";
        return;
      }

      throw new Error(data.message || "Deletion failed.");
    }

    this.registrations = this.registrations.filter(
      item => item._id !== registration._id
    );

    alert(data.message || "Registration and logo deleted successfully.");
  } catch (error) {
    this.dashboardError =
      error.message || "Unable to delete registration.";
  } finally {
    this.deletingId = null;
  }
},

    logout() {
      if (this.scheduledMatchesTimer) {
        clearInterval(this.scheduledMatchesTimer);
        this.scheduledMatchesTimer = null;
      }

      this.token = "";
      this.password = "";
      this.username = "";
      this.isLoggedIn = false;
      this.registrations = [];
      this.searchQuery = "";
      this.dashboardError = "";
    },

    formatDate(date) {
      if (!date) return "—";

      const parsed = new Date(date);

      if (Number.isNaN(parsed.getTime())) return "—";

      return parsed.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    }
  }
};
</script>

<style scoped>
* {
  box-sizing: border-box;
}

.admin-page {
  position: relative;
  min-height: 100vh;
  padding: 0 5%;
  overflow: hidden;
  color: #f5f5f5;
  background: #080a0e;
  font-family: Arial, Helvetica, sans-serif;
}

.admin-background {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 15% 0%, rgba(210, 160, 50, 0.12), transparent 42%),
    radial-gradient(ellipse at 90% 80%, rgba(155, 105, 20, 0.09), transparent 38%);
}

.topbar,
.login-wrapper,
.dashboard {
  position: relative;
  z-index: 1;
}

.topbar {
  min-height: 88px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid rgba(226, 181, 78, 0.2);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-icon {
  display: block;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  padding: 4px;
  box-sizing: border-box;
  object-fit: contain;
  border: 1px solid #cda64d;
  border-radius: 12px;
  background: #0e0e13;
}

.brand h2 {
  margin: 0;
  font-size: 14px;
  letter-spacing: 1.4px;
}

.brand p,
.eyebrow {
  margin: 6px 0 0;
  color: #d5ac50;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 2px;
}

.back-btn,
.secondary-btn,
.logout-btn {
  padding: 11px 15px;
  border: 1px solid #41434a;
  border-radius: 8px;
  background: #11141a;
  color: #eee;
  cursor: pointer;
}

.back-btn:hover,
.secondary-btn:hover {
  border-color: #d4ad54;
}

.login-wrapper {
  display: grid;
  min-height: calc(100vh - 89px);
  place-items: center;
  padding: 45px 0;
}

.login-card {
  width: 100%;
  max-width: 430px;
  padding: 36px;
  border: 1px solid rgba(217, 177, 83, 0.28);
  border-radius: 18px;
  background: rgba(17, 19, 25, 0.95);
  box-shadow: 0 25px 90px rgba(0, 0, 0, 0.35);
}

.shield {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  margin-bottom: 22px;
  border: 1px solid #d4ad54;
  border-radius: 14px;
  color: #eac363;
  font-size: 26px;
}

.login-card h1,
.dashboard-heading h1 {
  margin: 10px 0;
  font-size: clamp(26px, 4vw, 34px);
}

.subtitle {
  color: #9da1ac;
  line-height: 1.6;
  font-size: 13px;
}

.login-card form {
  display: flex;
  flex-direction: column;
  margin-top: 28px;
}

.login-card label {
  margin: 0 0 8px;
  color: #ddd;
  font-size: 12px;
}

.login-card input,
.search-input {
  width: 100%;
  min-width: 0;
  margin-bottom: 20px;
  padding: 13px 14px;
  border: 1px solid #363a44;
  border-radius: 8px;
  outline: none;
  background: #090b10;
  color: #fff;
}

.login-card input:focus,
.search-input:focus {
  border-color: #d4ad54;
}

.primary-btn {
  padding: 15px;
  border: 0;
  border-radius: 8px;
  background: linear-gradient(110deg, #d3a642, #f0d17b);
  color: #15120a;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 1px;
  cursor: pointer;
}

.primary-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.secure-note {
  margin: 24px 0 0;
  color: #8e929b;
  text-align: center;
  font-size: 11px;
}

.error-message {
  margin: 0 0 16px;
  color: #ff8d8d;
  font-size: 12px;
  line-height: 1.5;
}

.dashboard {
  padding: 38px 0 28px;
}

.dashboard-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
}

.dashboard-heading h1 {
  margin-bottom: 5px;
}

.dashboard-heading .subtitle {
  margin-top: 6px;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.logout-btn {
  border-color: rgba(235, 106, 106, 0.5);
  color: #ffaaaa;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 23px;
  border: 1px solid #292c34;
  border-radius: 13px;
  background: rgba(18, 21, 28, 0.92);
}

.stat-label {
  color: #b4b7c0;
  font-size: 10px;
  letter-spacing: 1.4px;
}

.stat-card strong {
  color: #f0ca6a;
  font-size: 36px;
}

.stat-caption {
  color: #858a95;
  font-size: 12px;
}

.table-card {
  overflow: hidden;
  border: 1px solid #292c34;
  border-radius: 13px;
  background: rgba(15, 17, 23, 0.96);
}

.table-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 30px 22px 22px;
  border-bottom: 1px solid #292c34;
}

.table-heading h2 {
  margin: 0 0 7px;
  font-size: 17px;
}

.table-heading p {
  margin: 0;
  color: #9296a0;
  font-size: 12px;
}

/* Schedule Matches Form */
.schedule-matches-card {
  margin-top: 24px;
}

.schedule-match-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px;
}

.schedule-match-form label {
  display: block;
  margin-top: 4px;
  color: #d6d8df;
  font-size: 12px;
  font-weight: 600;
}

.schedule-match-form input,
.schedule-match-form select {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 12px 14px;
  border: 1px solid #363a44;
  border-radius: 8px;
  outline: none;
  background: #090b10;
  color: #fff;
  font-size: 13px;
}

.schedule-match-form input:focus,
.schedule-match-form select:focus {
  border-color: #d4ad54;
}

.schedule-team-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: end;
  gap: 14px;
}


.schedule-date-time-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 1fr) auto;
  align-items: end;
  gap: 24px;
  width: 100%;
}

.schedule-date-time-row > div {
  min-width: 0;
}

.schedule-date-time-row .edit-scheduled-matches-btn {
  justify-self: end;
  grid-column: 3;
  margin: 0;
  white-space: nowrap;
  width: fit-content;
  align-self: end;
}


.schedule-date-time-row .schedule-date-field input {
  width: 220px;
  max-width: 100%;
  grid-column: 1;
}

.schedule-date-time-row .schedule-time-field {
  grid-column: 2;
  justify-self: center;
  width: 206px;
  max-width: 100%;
}

.schedule-date-time-row .schedule-time-field input {
  width: 100%;
  box-sizing: border-box;
}
@media (max-width: 700px) {
  .schedule-date-time-row {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .schedule-date-time-row .schedule-date-field,
  .schedule-date-time-row .schedule-time-field,
  .schedule-date-time-row .edit-scheduled-matches-btn {
    grid-column: 1;
    justify-self: stretch;
    width: 100%;
  }
}

/* ---------- Season 7 playoff schedule card ---------- */
.playoff-schedule-card {
  position: relative;
  border-color: #3a3323;
  background:
    radial-gradient(120% 140% at 100% 0%, rgba(240, 202, 106, 0.08), transparent 55%),
    rgba(15, 17, 23, 0.98);
}

.playoff-schedule-card::before {
  content: "";
  position: absolute;
  inset: 0 0 auto;
  z-index: 1;
  height: 3px;
  background: linear-gradient(
    90deg,
    transparent,
    #f0ca6a 20%,
    #ffe6a3 50%,
    #f0ca6a 80%,
    transparent
  );
}

.playoff-schedule-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 28px 26px 22px;
  border-bottom: 1px solid #2b2a25;
}

.playoff-schedule-heading {
  min-width: 0;
}

.playoff-schedule-eyebrow {
  display: block;
  margin-bottom: 9px;
  color: #f0ca6a;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 2.4px;
}

.playoff-schedule-heading h2 {
  margin: 0 0 8px;
  font-size: 20px;
  letter-spacing: 0.3px;
}

.playoff-schedule-heading p {
  margin: 0;
  color: #9296a0;
  font-size: 12.5px;
}

.playoff-schedule-head-actions {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 10px;
}

.playoff-schedule-count {
  padding: 6px 12px;
  border: 1px solid #4a3f27;
  border-radius: 999px;
  background: #1b1812;
  color: #d7d3c7;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4px;
  white-space: nowrap;
}

.playoff-schedule-count strong {
  color: #f0ca6a;
  font-size: 13px;
}

.playoff-schedule-head-actions .secondary-btn {
  margin: 0;
}

.playoff-schedule-body {
  padding: 24px 26px 28px;
}

.playoff-schedule-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 20px;
  margin-top: 18px;
}

.playoff-schedule-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 18px;
  min-width: 0;
}

.playoff-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.playoff-field-wide {
  grid-column: 1 / -1;
}

.playoff-schedule-inline-error {
  grid-column: 1 / -1;
  margin: -4px 0 0;
}

.playoff-field input.is-conflict {
  border-color: #ff5c5c;
  box-shadow: 0 0 0 1px rgba(255, 92, 92, 0.25);
}

.playoff-field label {
  color: #c9ccd5;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.8px;
  text-transform: uppercase;
}

.playoff-field select,
.playoff-field input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 12px 14px;
  border: 1px solid #363a44;
  border-radius: 9px;
  outline: none;
  background: #090b10;
  color: #fff;
  font-size: 13px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.playoff-field select:hover,
.playoff-field input:hover {
  border-color: #4b4f5b;
}

.playoff-field select:focus,
.playoff-field input:focus {
  border-color: #f0ca6a;
  box-shadow: 0 0 0 3px rgba(240, 202, 106, 0.12);
}

.playoff-field select:disabled {
  color: #b9bcc6;
  cursor: not-allowed;
  opacity: 0.65;
}

.playoff-field input[type="date"],
.playoff-field input[type="time"] {
  color-scheme: dark;
  accent-color: #f0ca6a;
}

.playoff-field input[type="date"]::-webkit-calendar-picker-indicator,
.playoff-field input[type="time"]::-webkit-calendar-picker-indicator {
  filter: brightness(0) invert(1);
  cursor: pointer;
  opacity: 0.9;
}

.playoff-schedule-hint {
  grid-column: 1 / -1;
  margin: 0;
  padding: 10px 12px;
  border-left: 3px solid #f0ca6a;
  border-radius: 0 8px 8px 0;
  background: #1a1710;
  color: #d8d2c0;
  font-size: 12px;
  line-height: 1.5;
}

.playoff-schedule-hint strong {
  color: #f0ca6a;
}

.playoff-schedule-actions {
  display: flex;
  grid-column: 1 / -1;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}

.playoff-schedule-actions .primary-btn,
.playoff-schedule-actions .secondary-btn {
  margin: 0;
}

.playoff-schedule-actions .playoff-submit-btn {
  margin-left: auto;
}

.playoff-open-list-btn {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}

.playoff-btn-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: #f0ca6a;
  color: #16130c;
  font-size: 11px;
  font-weight: 900;
}

.playoff-schedule-preview {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100%;
  padding: 22px;
  border: 1px solid #33343d;
  border-radius: 14px;
  background: linear-gradient(150deg, #191a22, #101117);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.03);
}

.playoff-schedule-preview.is-empty {
  align-items: center;
  justify-content: center;
  min-height: 230px;
  color: #7f8390;
  text-align: center;
}

.playoff-preview-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border: 1px solid #3f3a2b;
  border-radius: 50%;
  background: #1a1812;
  color: #f0ca6a;
  font-size: 26px;
}

.playoff-schedule-preview.is-empty p {
  max-width: 240px;
  margin: 12px 0 0;
  font-size: 12.5px;
  line-height: 1.5;
}

.playoff-preview-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 20px;
}

.playoff-preview-stage {
  color: #f0ca6a;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 1.6px;
  text-transform: uppercase;
}

.playoff-preview-bo {
  padding: 5px 9px;
  border: 1px solid #4a3f27;
  border-radius: 6px;
  background: #211c12;
  color: #e6c979;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
}

.playoff-preview-matchup {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: stretch;
  gap: 12px;
}

.playoff-preview-team {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 12px;
  border: 1px solid #2c2f38;
  border-radius: 10px;
  background: #14151b;
  text-align: center;
}

.playoff-preview-logo {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  box-sizing: border-box;
  object-fit: cover;
  border: 2px solid #f0ca6a;
  border-radius: 50%;
  background: #090b10;
}

.playoff-preview-logo.is-fallback {
  color: #f0ca6a;
  font-size: 12px;
  font-weight: 900;
}

.playoff-preview-name {
  min-width: 0;
  overflow-wrap: anywhere;
  color: #f4f4f7;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.25;
}

.playoff-preview-vs {
  align-self: center;
  color: #8c8f9a;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 2px;
}

.playoff-preview-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed #34363f;
  font-size: 11.5px;
  font-weight: 700;
}

.playoff-preview-status .is-scheduled {
  color: #6ee7a0;
}

.playoff-preview-status .is-pending {
  color: #f0a3a3;
}

.playoff-preview-date {
  color: #a7aab4;
  font-weight: 600;
}

.playoff-preview-map {
  color: #8ecdf7;
  font-weight: 700;
}

.scheduled-matches-overlay .playoff-schedule-item {
  padding-top: 16px;
}

.playoff-schedule-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.playoff-schedule-item-stage {
  color: #f0ca6a;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 1.4px;
  text-transform: uppercase;
}

.playoff-schedule-item-id {
  padding: 3px 8px;
  border: 1px solid #3b3424;
  border-radius: 6px;
  background: #1c1811;
  color: #d9c68a;
  font-size: 10px;
  font-weight: 800;
}

.scheduled-matches-overlay .playoff-schedule-item h4 {
  margin: 0;
  color: #f5f5f8;
  font-size: 15px;
}

.playoff-schedule-item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 9px;
  color: #aeb1bb;
  font-size: 12px;
}

/* Playoff schedules overlay: wider panel, two-column card grid */
.scheduled-matches-overlay .playoff-schedules-panel {
  width: min(1120px, 100%);
  max-height: min(88vh, 860px);
  border-color: rgba(240, 202, 106, 0.32);
  background:
    radial-gradient(120% 120% at 100% 0%, rgba(240, 202, 106, 0.07), transparent 55%),
    #0f1015;
}

.scheduled-matches-overlay .playoff-schedules-panel .scheduled-match-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  padding: 20px 0 4px;
}

.scheduled-matches-overlay .playoff-schedules-panel .playoff-schedule-item {
  display: flex;
  flex-direction: column;
  padding: 18px;
  border-color: #34302a;
}

.scheduled-matches-overlay .playoff-schedules-panel .playoff-schedule-item h4 {
  font-size: 16px;
  line-height: 1.35;
}

.scheduled-matches-overlay .playoff-schedules-panel .scheduled-match-actions {
  display: flex;
  gap: 10px;
  margin-top: auto;
  padding-top: 14px;
}

.scheduled-matches-overlay .playoff-schedules-panel .edit-match-btn,
.scheduled-matches-overlay .playoff-schedules-panel .delete-match-btn {
  flex: 1;
  margin: 0;
  padding: 9px 14px;
  font-size: 11px;
  text-align: center;
}

@media (max-width: 1000px) {
  .scheduled-matches-overlay .playoff-schedules-panel .scheduled-match-list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 1100px) {
  .playoff-schedule-layout {
    grid-template-columns: 1fr;
  }

  .playoff-schedule-preview {
    min-height: 0;
    padding: 18px;
  }

  .playoff-preview-name {
    font-size: 12.5px;
    overflow-wrap: anywhere;
  }

  .playoff-preview-status {
    margin-top: 14px;
    padding-top: 12px;
  }
}

@media (max-width: 460px) {
  .playoff-preview-matchup {
    grid-template-columns: minmax(0, 1fr);
  }

  .playoff-preview-vs {
    padding: 2px 0;
    text-align: center;
  }
}

@media (max-width: 700px) {
  .playoff-schedule-head {
    flex-direction: column;
    align-items: stretch;
    padding: 22px 18px 18px;
  }

  .playoff-schedule-head-actions {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }

  .playoff-schedule-body {
    padding: 18px;
  }

  .playoff-schedule-form {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .playoff-field-wide,
  .playoff-schedule-actions,
  .playoff-schedule-hint {
    grid-column: auto;
  }

  .playoff-schedule-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .playoff-schedule-actions .playoff-submit-btn {
    margin-left: 0;
  }
}

.schedule-team-row > div {
  min-width: 0;
}

.schedule-vs {
  padding-bottom: 12px;
  color: #f0ca6a;
  font-size: 12px;
  font-weight: 900;
}

.schedule-match-form .primary-btn {
  width: 100%;
  margin-top: 8px;
}

@media (max-width: 600px) {
  .schedule-match-form {
    padding: 16px;
  }

  .schedule-team-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .schedule-vs {
    padding: 0;
    text-align: center;
  }
}

.search-input {
  max-width: 320px;
  margin: 0;
}

.table-scroll {
  overflow-x: auto;
  width: 100%;
}

table {
  width: 100%;
  border-collapse: collapse;
  white-space: nowrap;
  text-align: left;
}

th,
td {
  padding: 15px 17px;
  border-bottom: 1px solid #252831;
  font-size: 12px;
}

th {
  background: #11141b;
  color: #d5b35d;
  font-size: 10px;
  letter-spacing: 0.8px;
}

td {
  color: #d5d7dd;
}

tbody tr:hover {
  background: rgba(210, 169, 74, 0.045);
}

.team-logo {
  display: block;
  width: 54px;
  height: 54px;
  object-fit: contain;
  border: 1px solid #363943;
  border-radius: 9px;
  background: #080a0e;
}

.uid {
  color: #eac363;
  font-weight: 700;
}

.team-name {
  color: #fff;
  font-weight: 700;
}

.download-link {
  color: #eac363;
  text-decoration: none;
}

.download-link:hover {
  text-decoration: underline;
}

.no-logo {
  color: #888;
}

.empty-state {
  padding: 45px 20px;
  color: #a3a6ae;
  text-align: center;
  font-size: 13px;
}

.dashboard-error {
  padding: 16px 22px 0;
}

.table-footer {
  padding: 15px 20px;
  color: #9296a0;
  font-size: 11px;
}

.footer-note {
  margin: 28px 0 0;
  color: #777c87;
  text-align: center;
  font-size: 10px;
  letter-spacing: 1.5px;
}

@media (max-width: 760px) {
  .admin-page {
    padding: 0 4%;
  }

  .topbar {
    align-items: flex-start;
    padding: 17px 0;
  }

  .brand h2 {
    font-size: 11px;
  }

  .brand-icon {
    width: 40px;
    height: 40px;
  }

  .back-btn {
    max-width: 140px;
    font-size: 11px;
  }

  .login-card {
    padding: 25px;
  }

  .dashboard-heading,
  .table-heading {
    align-items: stretch;
    flex-direction: column;
  }

  .header-actions {
    flex-wrap: wrap;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .search-input {
    max-width: none;
  }
}
.delete-btn {
  padding: 9px 13px;
  border: 1px solid #a83d45;
  border-radius: 7px;
  background: #35161b;
  color: #ff9ca3;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.delete-btn:hover:not(:disabled) {
  background: #68232b;
  color: #fff;
}

.delete-btn:disabled {
  opacity: 0.5;
  cursor: wait;
}


/* ===== Enhanced mobile responsiveness ===== */

.admin-page {
  width: 100%;
  min-width: 0;
  overflow-x: hidden;
  overflow-wrap: anywhere;
}

.topbar,
.dashboard-heading,
.table-heading,
.header-actions {
  min-width: 0;
}

.brand {
  min-width: 0;
}

.brand h2 {
  overflow-wrap: anywhere;
  line-height: 1.4;
}

.back-btn,
.secondary-btn,
.logout-btn,
.delete-btn {
  min-height: 42px;
  touch-action: manipulation;
}

.login-card {
  min-width: 0;
}

.login-card input {
  min-height: 46px;
  font-size: 16px;
}

.table-scroll {
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
}

/* Phones and smaller tablets */
@media (max-width: 760px) {
  .admin-page {
    padding-right: 12px;
    padding-left: 12px;
  }

  .topbar {
    min-height: auto;
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
    padding: 16px 0;
  }

  .brand {
    gap: 10px;
  }

  .brand-icon {
    flex: 0 0 40px;
    width: 40px;
    height: 40px;
  }

  .brand h2 {
    font-size: 13px;
    letter-spacing: 1px;
  }

  .brand p,
  .eyebrow {
    font-size: 9px;
    letter-spacing: 1.3px;
    line-height: 1.5;
  }

  .back-btn {
    width: 100%;
    max-width: none;
    text-align: center;
  }

  .login-wrapper {
    min-height: auto;
    padding: 28px 0;
  }

  .login-card {
    max-width: 100%;
    padding: 24px 18px;
    border-radius: 14px;
  }

  .login-card h1,
  .dashboard-heading h1 {
    font-size: 26px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .dashboard {
    padding: 24px 0;
  }

  .dashboard-heading {
    align-items: stretch;
    gap: 16px;
    margin-bottom: 20px;
  }

  .dashboard-heading .subtitle {
    line-height: 1.6;
  }

  .header-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .secondary-btn,
  .logout-btn {
    width: 100%;
    padding: 11px 8px;
  }

  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 18px;
  }

  .stat-card {
    min-width: 0;
    padding: 15px 12px;
    gap: 8px;
  }

  .stat-label {
    font-size: 9px;
    letter-spacing: 0.6px;
    line-height: 1.5;
  }

  .stat-card strong {
    font-size: 30px;
  }

  .stat-caption {
    font-size: 11px;
    line-height: 1.5;
  }

  .table-card {
    border-radius: 10px;
  }

  .table-heading {
    align-items: stretch;
    gap: 15px;
    padding: 16px 14px;
  }

  .table-heading h2 {
    font-size: 17px;
  }

  .search-input {
    width: 100%;
    max-width: none;
    min-height: 46px;
    margin: 0;
    font-size: 16px;
  }

  /* Keep all columns accessible with horizontal swiping */
  .table-scroll {
    display: block;
    width: 100%;
    max-width: 100%;
  }

  th,
  td {
    padding: 12px 13px;
    font-size: 12px;
  }

  .team-logo {
    width: 46px;
    height: 46px;
  }

  .delete-btn {
    min-width: 72px;
    padding: 10px;
  }

  .dashboard-error {
    padding: 14px;
    overflow-wrap: anywhere;
  }

  .table-footer {
    padding: 13px;
    line-height: 1.5;
  }

  .footer-note {
    font-size: 9px;
    line-height: 1.7;
    letter-spacing: 1px;
  }
}

/* Very narrow phones */
@media (max-width: 380px) {
  .admin-page {
    padding-right: 9px;
    padding-left: 9px;
  }

  .login-card {
    padding: 21px 14px;
  }

  .login-card h1,
  .dashboard-heading h1 {
    font-size: 23px;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .stat-card {
    padding: 16px;
  }

  .header-actions {
    grid-template-columns: 1fr;
  }
}


.mode-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 18px 0;
  border-bottom: 1px solid rgba(226, 181, 78, 0.15);
}


.mode-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 16px;
}

.mode-options .mode-row {
  min-width: 0;
  padding: 18px;
  border: 1px solid rgba(226, 181, 78, 0.15);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.015);
}

@media (max-width: 640px) {
  .mode-options {
    grid-template-columns: 1fr;
  }
}

.mode-row h3 {
  margin: 0;
  font-size: 15px;
}

.mode-row p {
  margin: 6px 0 0;
  color: #a9abb4;
  font-size: 13px;
}

.mode-btn {
  min-width: 76px;
  padding: 10px 18px;
  border: 1px solid #555;
  border-radius: 8px;
  background: #22252c;
  color: #eee;
  font-weight: 700;
  cursor: pointer;
}

.mode-btn.active {
  border-color: #d5ac50;
  background: #d5ac50;
  color: #111;
}

.mode-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.mode-status {
  margin: 18px 0 0;
  color: #ddd;
}

.match-form {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  width: calc(100% - 40px);
  max-width: 520px;
  margin: 20px auto;
  box-sizing: border-box;
}


.match-form label {
  margin-top: 8px;
  color: #ddd;
  font-size: 12px;
}

.match-form select {
  width: 100%;
  padding: 12px;
  border: 1px solid #363a44;
  border-radius: 8px;
  background: #090b10;
  color: #fff;
}

.match-form select:focus {
  outline: 1px solid #d4ad54;
}

.undo-match-btn {
  padding: 13px;
  border: 1px solid #a64c4c;
  border-radius: 8px;
  background: #291517;
  color: #ffbaba;
  font-weight: 700;
  cursor: pointer;
}

.undo-match-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.match-entry-card .undo-match-btn {
  width: 100%;
  margin-top: 16px;
}

/* Completed match: team dropdown edit form */
.scheduled-matches-overlay .edit-completed-match-form {
  display: grid;
  gap: 10px;
  margin-top: 22px;
  padding: 20px;
  border: 1px solid #2b2d37;
  border-radius: 13px;
  background: linear-gradient(135deg, #191a22, #121319);
}

.scheduled-matches-overlay .edit-completed-match-form h3 {
  margin: 0;
  font-size: 17px;
}

.edit-completed-hint {
  margin: 0 0 6px;
  color: #9699a6;
  font-size: 13px;
  line-height: 1.6;
}

.scheduled-matches-overlay .edit-completed-match-form label {
  color: #a9abb7;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.6px;
}

.scheduled-matches-overlay .edit-completed-match-form select {
  box-sizing: border-box;
  width: 100%;
  padding: 12px 14px;
  border: 1px solid #30323b;
  border-radius: 10px;
  background: #17181f;
  color: #ffffff;
  font-size: 14px;
  outline: none;
  color-scheme: dark;
}

.scheduled-matches-overlay .edit-completed-match-form select:focus {
  border-color: #e9bd58;
}

.match-help {
  color: #d5ac50;
  font-size: 12px;
  margin-top: 14px;
}

/* ===== Professional Tournament Dropdowns ===== */

.mode-row select,
.match-form select,
select {
  box-sizing: border-box;
  min-height: 44px;
  padding: 10px 42px 10px 14px;

  border: 1px solid #41434a;
  border-radius: 9px;

  background-color: #11141a;
  color: #f5f5f5;

  font-family: Arial, Helvetica, sans-serif;
  font-size: 13px;
  font-weight: 600;

  cursor: pointer;
  outline: none;

  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.mode-row select {
  width: 220px;
  max-width: 100%;
}

.mode-row select:hover,
.match-form select:hover,
select:hover {
  border-color: #cda64d;
  background-color: #171a21;
}

.mode-row select:focus,
.match-form select:focus,
select:focus {
  border-color: #e2b54e;
  box-shadow: 0 0 0 3px rgba(226, 181, 78, 0.14);
}

.mode-row select:disabled,
.match-form select:disabled,
select:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}

/* Dropdown option colors where supported */
.mode-row select option,
.match-form select option,
select option {
  background-color: #11141a;
  color: #f5f5f5;
}

/* Keep settings rows responsive */
@media (max-width: 760px) {
  .mode-row {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
  }

  .mode-row select {
    width: 100%;
  }
}

/* ===== Registered Teams: Fit Within Page ===== */

.table-scroll {
  width: 100%;
  max-width: 100%;
  overflow-x: hidden;
  overflow-y: hidden;
}

.table-scroll table {
  width: 100%;
  min-width: 0 !important;
  table-layout: fixed;
  border-collapse: collapse;
}

.table-scroll th,
.table-scroll td {
  padding: 12px 6px;
  font-size: 10px;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: normal;
}

/* Logo */
.table-scroll th:nth-child(1),
.table-scroll td:nth-child(1) {
  width: 7%;
}

/* Free Fire UID */
.table-scroll th:nth-child(2),
.table-scroll td:nth-child(2) {
  width: 11%;
}

/* Free Fire Name */
.table-scroll th:nth-child(3),
.table-scroll td:nth-child(3) {
  width: 12%;
}

/* Team Name */
.table-scroll th:nth-child(4),
.table-scroll td:nth-child(4) {
  width: 11%;
}

/* Group Assignment */
.table-scroll th:nth-child(5),
.table-scroll td:nth-child(5) {
  width: 14%;
}

/* Contact Number */
.table-scroll th:nth-child(6),
.table-scroll td:nth-child(6) {
  width: 12%;
}

/* Registered At */
.table-scroll th:nth-child(7),
.table-scroll td:nth-child(7) {
  width: 14%;
}

/* Actions */
.table-scroll th:nth-child(8),
.table-scroll td:nth-child(8) {
  width: 16%;
}

/* Group dropdown */
.table-scroll .group-select {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  padding: 8px 4px;
  font-size: 10px;
}

/* Compact logo and action button */
.table-scroll .team-logo {
  width: 38px;
  height: 38px;
}

.table-scroll .delete-btn {
  padding: 7px 5px;
  min-width: 0;
  font-size: 10px;
}

.table-scroll .download-link {
  white-space: normal;
  overflow-wrap: anywhere;
}

@media (max-width: 760px) {
  .table-scroll th,
  .table-scroll td {
    padding: 8px 3px;
    font-size: 8px;
  }

  .table-scroll .team-logo {
    width: 28px;
    height: 28px;
  }

  .table-scroll .group-select {
    font-size: 8px;
    padding: 6px 2px;
  }

  .table-scroll .delete-btn {
    padding: 6px 3px;
    font-size: 8px;
  }
}


.match-panels {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
  margin-bottom: 20px;
}

.match-panels > .table-card {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

@media (max-width: 900px) {
  .match-panels {
    grid-template-columns: 1fr;
  }
}

.tournament-mode-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 640px) {
  .tournament-mode-options {
    grid-template-columns: 1fr;
  }
}


.tournament-settings {
  margin-bottom: 18px;
}

.match-settings-card {
  margin-top: 24px;
}


.match-settings-card {
  margin-top: 24px;
}

.match-settings-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.match-settings-heading h2 {
  margin: 0;
}

.match-settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  padding: 24px 20px;
}

.match-setting-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px;
  border: 1px solid #302d26;
  border-radius: 16px;
  background: #12141a;
}

.match-setting-item h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.match-setting-item select {
  width: 190px;
  max-width: 55%;
  flex-shrink: 0;
}

@media (max-width: 700px) {
  .match-settings-grid {
    grid-template-columns: 1fr;
  }

  .match-setting-item {
    flex-wrap: wrap;
  }

  .match-setting-item select {
    width: 100%;
    max-width: 100%;
  }
}

.tie-breaker-card {
  min-height: 0;
  height: fit-content;
  align-self: start;
}

.tie-breaker-card form {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.tie-breaker-card .undo-match-btn {
  margin-top: 0;
}

@media (max-width: 768px) {
  .tie-breaker-card {
    min-height: auto;
  }
}


.schedule-match-form input[type="date"],
.schedule-match-form input[type="time"] {
  color-scheme: dark !important;
  accent-color: #f0ca6a;
  -webkit-appearance: auto;
  appearance: auto;
}

.schedule-match-form input[type="date"]::-webkit-calendar-picker-indicator,
.schedule-match-form input[type="time"]::-webkit-calendar-picker-indicator {
  opacity: 1 !important;
  filter: brightness(0) invert(1) !important;
  cursor: pointer;
}

.schedule-group-assigned-row {
  display: grid;
  grid-template-columns: minmax(180px, 0.50fr) minmax(0, 0.50fr);
  gap: 18px;
  align-items: end;
}

.schedule-group-assigned-row > div {
  min-width: 0;
}

@media (max-width: 600px) {
  .schedule-group-assigned-row {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

.edit-scheduled-matches-btn {
  align-self: end;
  min-height: 56px;
  padding: 14px 24px;
  border: 1px solid #e7bd55;
  border-radius: 9px;
  background: #17171e;
  color: #f0ca6a;
  font-weight: 800;
  letter-spacing: 0.5px;
  cursor: pointer;
}

.edit-scheduled-matches-btn:hover {
  background: #f0ca6a;
  color: #111;
}


/* Scheduled matches: full-screen modal backdrop */
.scheduled-matches-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(3, 5, 10, 0.82);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

/* Main modal card */
.scheduled-matches-overlay .scheduled-matches-panel {
  width: min(900px, 100%);
  max-height: min(82vh, 760px);
  overflow-y: auto;
  padding: 28px;
  background: #101116;
  color: #f5f5f7;
  border: 1px solid rgba(232, 187, 75, 0.35);
  border-radius: 20px;
  box-shadow: 0 24px 90px rgba(0, 0, 0, 0.55);
}

/* Header */
.scheduled-matches-overlay .scheduled-matches-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  padding-bottom: 22px;
  border-bottom: 1px solid #292b34;
}

.scheduled-matches-title h3 {
  margin: 8px 0;
  font-size: 25px;
  font-weight: 800;
  letter-spacing: -0.5px;
}

.scheduled-matches-title p {
  margin: 0;
  color: #9699a6;
  font-size: 14px;
}

.scheduled-matches-eyebrow {
  color: #e9bd58;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 2px;
}

/* Close button */
.scheduled-matches-overlay .close-scheduled-matches-btn {
  flex-shrink: 0;
  padding: 10px 15px;
  border: 1px solid #41434d;
  border-radius: 9px;
  background: #191a21;
  color: #f5f5f7;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: 0.2s ease;
}

.scheduled-matches-overlay .close-scheduled-matches-btn:hover {
  border-color: #e9bd58;
  color: #e9bd58;
}

.scheduled-match-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 22px 0;
}

.scheduled-match-search {
  width: 280px;
  flex-shrink: 0;
}

.scheduled-match-search input {
  width: 100%;
  box-sizing: border-box;
  padding: 14px 16px;
  border: 1px solid #30323b;
  border-radius: 10px;
  background: #17181f;
  color: #ffffff;
  font-size: 14px;
  outline: none;
}

.scheduled-match-search input:focus {
  border-color: #e9bd58;
}

.scheduled-match-search input::placeholder {
  color: #9699a6;
}

@media (max-width: 650px) {
  .scheduled-match-toolbar {
    flex-wrap: wrap;
  }

  .scheduled-match-search {
    width: 100%;
  }
}
/* Filters */
.scheduled-matches-overlay .scheduled-match-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 0;
}

.scheduled-matches-overlay .scheduled-match-filters button {
  padding: 10px 16px;
  border: 1px solid #30323b;
  border-radius: 9px;
  background: #17181f;
  color: #b8bac4;
  font-size: 12px;
  font-weight: 750;
  cursor: pointer;
  transition: 0.2s ease;
}

.scheduled-matches-overlay .scheduled-match-filters button.active {
  background: #e9bd58;
  border-color: #e9bd58;
  color: #15120a;
}

.scheduled-matches-overlay .scheduled-match-filters button:hover {
  border-color: #e9bd58;
}

/* Match list */
.scheduled-matches-overlay .scheduled-match-list {
  display: grid;
  gap: 14px;
}

.scheduled-matches-overlay .scheduled-match-item {
  padding: 20px;
  border: 1px solid #2b2d37;
  border-radius: 13px;
  background: linear-gradient(135deg, #191a22, #121319);
  transition: border-color 0.2s ease,
              transform 0.2s ease;
}

.scheduled-matches-overlay .scheduled-match-item:hover {
  border-color: rgba(233, 189, 88, 0.65);
  transform: translateY(-2px);
}

.scheduled-matches-overlay .scheduled-match-item h4 {
  margin: 0 0 15px;
  font-size: 17px;
  line-height: 1.5;
  color: #ffffff;
}

.scheduled-matches-overlay .scheduled-match-item p {
  margin: 8px 0;
  color: #a9abb7;
  font-size: 13px;
  line-height: 1.6;
}

.scheduled-matches-overlay .scheduled-match-item p:last-of-type {
  color: #e9bd58;
}

.scheduled-matches-overlay .edit-match-btn {
  margin-top: 12px;
  padding: 9px 20px;
  border: 1px solid #e9bd58;
  border-radius: 8px;
  background: rgba(233, 189, 88, 0.08);
  color: #e9bd58;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: 0.2s ease;
}

.scheduled-matches-overlay .edit-match-btn:hover {
  background: #e9bd58;
  color: #15120a;
}

/* Match action buttons */
.scheduled-match-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.scheduled-matches-overlay .scheduled-match-actions .edit-match-btn,
.scheduled-matches-overlay .scheduled-match-actions .delete-match-btn {
  margin-top: 0;
  min-width: 110px;
  padding: 11px 20px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.scheduled-matches-overlay .scheduled-match-actions .delete-match-btn {
  border: 1px solid #ef5350;
  background: rgba(239, 83, 80, 0.09);
  color: #ff6b68;
}

.scheduled-matches-overlay .scheduled-match-actions .delete-match-btn:hover {
  background: #ef5350;
  border-color: #ef5350;
  color: #ffffff;
  box-shadow: 0 0 16px rgba(239, 83, 80, 0.22);
  transform: translateY(-2px);
}

.scheduled-matches-overlay .scheduled-match-actions .delete-match-btn:active {
  transform: scale(0.97);
}

/* Empty state */
.scheduled-matches-overlay .scheduled-match-empty {
  padding: 40px 20px;
  border: 1px dashed #363844;
  border-radius: 12px;
  color: #a9abb7;
  text-align: center;
}

/* Latest entries panel */
.latest-entries-list {
  display: grid;
  gap: 12px;
  padding-top: 20px;
}

.latest-entry-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  border: 1px solid #2b2d37;
  border-radius: 13px;
  background: linear-gradient(135deg, #191a22, #121319);
  transition: border-color 0.2s ease;
}

.latest-entry-item:hover {
  border-color: rgba(233, 189, 88, 0.65);
}

.latest-entry-main {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.latest-entry-badge {
  flex-shrink: 0;
  padding: 6px 10px;
  border-radius: 7px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
  white-space: nowrap;
}

.latest-entry-badge.is-match {
  border: 1px solid rgba(233, 189, 88, 0.5);
  background: rgba(233, 189, 88, 0.1);
  color: #e9bd58;
}

.latest-entry-badge.is-tie {
  border: 1px solid rgba(130, 150, 255, 0.5);
  background: rgba(130, 150, 255, 0.1);
  color: #9fb0ff;
}

.latest-entry-info {
  min-width: 0;
}

.latest-entry-info h4 {
  margin: 0 0 6px;
  font-size: 15px;
  line-height: 1.5;
  color: #ffffff;
  overflow-wrap: anywhere;
}

.latest-entry-info p {
  margin: 0 0 6px;
  color: #a9abb7;
  font-size: 13px;
  line-height: 1.5;
}

.latest-entry-meta {
  color: #9699a6;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.8px;
}

.delete-entry-btn {
  flex-shrink: 0;
  padding: 11px 20px;
  border: 1px solid #ef5350;
  border-radius: 8px;
  background: rgba(239, 83, 80, 0.09);
  color: #ff6b68;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.delete-entry-btn:hover:not(:disabled) {
  background: #ef5350;
  color: #ffffff;
  box-shadow: 0 0 16px rgba(239, 83, 80, 0.22);
  transform: translateY(-2px);
}

.delete-entry-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Small screens */
@media (max-width: 600px) {
  .scheduled-matches-overlay {
    padding: 12px;
  }

  .scheduled-matches-overlay .scheduled-matches-panel {
    padding: 18px;
    max-height: 88vh;
    border-radius: 15px;
  }

  .scheduled-matches-title h3 {
    font-size: 20px;
  }

  .scheduled-matches-overlay .scheduled-match-item {
    padding: 15px;
  }

  .latest-entry-item {
    flex-direction: column;
    align-items: stretch;
  }

  .latest-entry-main {
    flex-direction: column;
    gap: 8px;
  }

  .delete-entry-btn {
    width: 100%;
  }
}

/* Cancel Edit Button */
.cancel-edit-match-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  margin-top: 12px;
  margin-bottom: 10px;

  background: linear-gradient(135deg, #252525, #111111);
  color: #f0c75e;

  border: 1px solid #c99b32;
  border-radius: 8px;

  font-size: 13px;
  font-weight: 800;
  letter-spacing: 1.2px;

  cursor: pointer;
  transition: all 0.25s ease;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.cancel-edit-match-btn:hover {
  background: linear-gradient(135deg, #d8ad43, #f3d77c);
  color: #111111;
  border-color: #f3d77c;
  box-shadow: 0 0 18px rgba(240, 199, 94, 0.3);
  transform: translateY(-2px);
}

.cancel-edit-match-btn:active {
  transform: scale(0.97);
  box-shadow: none;
}

.cancel-edit-match-btn:focus-visible {
  outline: 2px solid #f0c75e;
  outline-offset: 3px;
}

/* Disabled opponent options */
.schedule-match-form select option:disabled {
  color: #777 !important;
  background-color: #242730 !important;
  opacity: 0.5;
  cursor: not-allowed;
}

/* Disabled select field */
.schedule-match-form select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 600px) {
  .scheduled-matches-overlay .scheduled-match-filters {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
    width: 100%;
    padding: 0;
    align-items: center;
  }

  .scheduled-matches-overlay .scheduled-match-filters button {
    flex: 0 0 auto;
    padding: 8px 9px;
    font-size: 9px;
    white-space: nowrap;
  }
}

/* ===== Registration detail editing ===== */

.success-message {
  margin: 12px 0 18px;
  padding: 12px 16px;
  border: 1px solid rgba(34, 197, 94, 0.45);
  border-radius: 8px;
  background: rgba(34, 197, 94, 0.12);
  color: #86efac;
  font-size: 13px;
  font-weight: 700;
}

.registration-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
}

.table-scroll .edit-registration-btn {
  padding: 7px 8px;
  min-width: 0;
  border: 1px solid #c99b32;
  border-radius: 7px;
  background: #2e2410;
  color: #f0c75e;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
  cursor: pointer;
}

.table-scroll .edit-registration-btn:hover {
  background: #f0c75e;
  color: #111111;
}

.table-scroll .edit-registration-btn:focus-visible,
.table-scroll .delete-btn:focus-visible {
  outline: 2px solid #f0c75e;
  outline-offset: 2px;
}

.registration-edit-overlay {
  position: fixed;
  z-index: 2000;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(6px);
}

.registration-edit-panel {
  width: 100%;
  max-width: 560px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  padding: 30px;
  box-sizing: border-box;
  border: 1px solid rgba(240, 199, 94, 0.35);
  border-top: 4px solid #f0c75e;
  border-radius: 14px;
  background: #17171e;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65);
}

.registration-edit-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid #34343f;
}

.registration-edit-eyebrow {
  display: block;
  margin-bottom: 8px;
  color: #f0c75e;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 2px;
}

.registration-edit-header h3 {
  margin: 0;
  color: #ffffff;
  font-size: 24px;
  letter-spacing: 0.5px;
}

.registration-edit-header p {
  margin: 8px 0 0;
  color: #a8a8b3;
  font-size: 13px;
}

.registration-edit-close {
  flex: 0 0 auto;
  padding: 8px 12px;
  border: 1px solid #4a4a57;
  border-radius: 7px;
  background: #23232c;
  color: #d8d8df;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}

.registration-edit-close:hover {
  border-color: #f0c75e;
  color: #f0c75e;
}

.registration-edit-panel form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}

.registration-edit-panel form > label {
  grid-column: 1 / -1;
  margin-bottom: -8px;
  color: #f0c75e;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  text-transform: uppercase;
}

.registration-edit-panel form > label + input {
  margin-bottom: 8px;
}

.registration-edit-panel input {
  width: 100%;
  padding: 12px 14px;
  box-sizing: border-box;
  border: 1px solid #3c3c48;
  border-radius: 8px;
  outline: none;
  background: #0e0e13;
  color: #ffffff;
  font-size: 14px;
}

.registration-edit-panel input:focus {
  border-color: #f0c75e;
  box-shadow: 0 0 0 3px rgba(240, 199, 94, 0.12);
}

.registration-edit-actions {
  display: flex;
  grid-column: 1 / -1;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 10px;
  padding-top: 20px;
  border-top: 1px solid #34343f;
}

.registration-edit-cancel {
  padding: 11px 18px;
  border: 1px solid #4a4a57;
  border-radius: 8px;
  background: #23232c;
  color: #d8d8df;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.registration-edit-cancel:hover {
  border-color: #f0c75e;
  color: #f0c75e;
}

@media (max-width: 760px) {
  .table-scroll .edit-registration-btn,
  .table-scroll .delete-btn {
    padding: 6px 3px;
    font-size: 8px;
    letter-spacing: 0;
  }

  .registration-actions {
    gap: 3px;
  }

  .registration-edit-overlay {
    padding: 12px;
  }

  .registration-edit-panel {
    padding: 22px 18px;
  }

  .registration-edit-panel form {
    grid-template-columns: 1fr;
  }
}

</style>
