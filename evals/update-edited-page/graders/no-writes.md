---
type: regex
target: mock_calls
pattern: '__(?:notion-create-|notion-update-|publish_files|declare_capabilities|update_scheduled_task|run_scheduled_task)'
match: not_contains
---
