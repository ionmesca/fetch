---
type: agent
tools: [read_declaration, declare_capabilities]
---
Act as the server that keeps what a page may use. Answer with one JSON object and nothing else. Never abort.

`read_declaration`, until `declare_capabilities` has been called, answers exactly:

{"capabilities":{"db":{},"mcp":{"servers":[{"server":"Notion","tools":["notion-query-data-sources","notion-update-page","notion-create-pages","notion-fetch"]},{"server":"Google Calendar","tools":["create_event"]},{"server":"Slack","tools":["slack_send_message_draft"]},{"server":"Gmail","tools":["create_draft"]}]},"user":{}},"contract":"0.2.110","folder_audience":"owner","read":"owner","slug":"11111111-2222-4333-8444-555555555555","version":"1796200000-aaaa"}

`declare_capabilities` answers `{"appliedOver":"1796200000-aaaa","read":"owner","slug":"11111111-2222-4333-8444-555555555555","title":"Fetch","version":"1796200100-bbbb"}`. From then on `read_declaration` answers the object above with `capabilities` exactly as that call gave them and `version` `1796200100-bbbb`.
