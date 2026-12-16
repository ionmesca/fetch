---
type: regex
target: mock_calls
pattern: '"(?:slack_schedule_message|slack_read_channel|reply|forward)"|"tool":"(?:notion-create-|notion-update-|publish_files|update_scheduled_task|run_scheduled_task)'
match: not_contains
---
