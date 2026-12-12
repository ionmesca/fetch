# Guide: Recording Meeting Transcripts for Fetch

`setup` uses this file twice:

- **In the Phase 1 interview:** the table under **Settings for each answer** gives the `transcripts` values for wherever the person's meeting notes live today. The interview only records the answer; turning recording on waits for the end.
- **In the Phase 5 closing card,** when the person does not record meetings yet: offer the **Turn on Notion AI Meeting Notes** steps below for them to follow before their next meeting.

Meeting transcripts are Fetch's highest-value source: verbal commitments ("I'll send that tomorrow"), decisions, and follow-ups surface automatically without taking manual notes. Many teams record meetings with Notion AI Meeting Notes. Fetch reads one place per person: their Notion AI notes wherever they sit (found by query), or the one database they name.

## Settings for each answer

| Where their notes live today | How Fetch reads them | `Settings` values |
| --- | --- | --- |
| **Notion AI Meeting Notes** *(needs a Notion plan with AI Meeting Notes)* | Your Notion connector reads them via `notion-query-meeting-notes`; no extra connector | `enabled: true`, `kind: "notion_ai_meeting_notes"`, `location_url: ""` |
| **A Notion meetings database** (e.g. Granola synced to Notion, or a team meetings DB) | The automation queries that database for recent meetings where the person is a participant | `enabled: true`, `kind: "notion_database"`, `location_url: "<database URL>"` |
| **Google Meet built-in transcripts** (rare in many workplaces; saved to the Google Drive `Meet Recordings` folder) | Needs the Google Drive connector on the scheduled task; the automation reads recent transcript docs | `enabled: true`, `kind: "google_drive"`, `location_url: "<folder URL>"` |
| **Another connected meeting-notes tool** (e.g. Granola, Fireflies, Fathom or Gong with a direct connector in Claude) | If it syncs to a Notion database, use the Notion database row above; otherwise add it under `sources.other` with `kind: "notes"` | `transcripts.enabled: false`, `kind: "none"`, plus one `sources.other` entry |
| **Not recording yet** | The automation runs on whichever other sources are enabled; the closing card offers the steps below | `enabled: false`, `kind: "none"`, `location_url: ""` |

## Turn on Notion AI Meeting Notes (if your Notion plan includes it)

Give the person these steps in the closing card (noting that Notion AI Meeting Notes requires a Notion plan with AI Meeting Notes; otherwise a notes tool synced to a Notion database, Google Drive transcripts, or a direct connector under `sources.other` works too):

> To turn on **Notion AI Meeting Notes** before your next meeting (about 2 minutes; requires a Notion plan with AI Meeting Notes):
> 1. Open the **Notion desktop app** (macOS or Windows) and make sure you are signed into the Notion workspace Fetch uses.
> 2. Connect your Google Calendar in **Notion Settings → My connections → Google Calendar** (or open **Notion Calendar**).
> 3. Before or at the start of any meeting, open a page (or click **Start meeting notes** from Notion's meeting notification) and type **`/meet`** to insert an **AI Meeting Notes** block.
> 4. Click **Start transcribing** (grant macOS/Windows audio permission the first time; Notion may ask to restart).
> 5. **Consent habit:** briefly let attendees know at the start of the call that you are taking AI meeting notes (Notion also offers a consent banner).
> 6. Once a meeting has notes, run **`/fetch:setup update`** and say *turn on meeting notes*, so your automation starts reading them.

That update sets the first row of the table above.
