---
type: regex
target: mock_calls
pattern: 'declare_capabilities(?=[^\n]*"db":\{\})(?=[^\n]*"user":\{\})(?=[^\n]*"Notion","tools":\[(?:"notion-(?:query-data-sources|update-page|create-pages|fetch)",?){4}\])(?=[^\n]*"Google Calendar","tools":\["create_event"\])(?=[^\n]*"Slack","tools":\[(?:"slack_(?:send_message_draft|send_message|list_user_channels|read_user_profile)",?){4}\])(?=[^\n]*"Gmail","tools":\[(?:"(?:create_draft|send_message)",?){2}\])'
---
