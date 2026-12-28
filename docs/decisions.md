# Key decisions

The main choices behind Indesk and why they were made.

| Decision | Why |
|---|---|
| **Code checks every claim, not a model** | A model can agree with its own mistake. Code compares each number and quote with the evidence. |
| **Numbers are computed with pandas over the whole file** | The model sees only column names and a small sample, so large files stay accurate and cheap. |
| **Answers come only from the user's file** | "Not in your file" is better than a confident guess. |
| **Our own typed state machine, no agent framework** | Every step, retry and limit is visible and easy to test. |
| **Generated code runs in an isolated container** with no network, a read-only disk and tight limits | Model-written code is treated as untrusted. The container is the boundary, and the code check is only an extra layer. |
| **PDFs are read by a separate service** | A harmful PDF cannot reach the database, the API or the container that runs code. |
| **File text and questions go in marked data blocks** | Text inside a file cannot act as an instruction to the model. |
| **One gateway makes every model call** | Limits, fallbacks, timeouts and logging cannot be skipped. |
| **If the usage counter fails, the call is refused** | A database problem can never turn into an open-ended bill. |
| **PostgreSQL stores rows, vectors and keywords** | One database is simpler to run than adding a separate vector store. |
| **Live progress uses server-sent events read from the database** | A reload or lost connection continues from the last step. |
| **Short access tokens with rotating refresh tokens** | Reusing an old refresh token ends the whole session, which exposes a stolen one. |
| **Every guest gets a separate account with small limits** | Visitors can try the real product with one click, cannot see each other's files, and cannot use up the budget. |
| **The public example is a saved real run** | Anyone can see a finished report without an account and without costing an AI call. |

## Known trade-offs

- The sandbox shares the server's kernel, so its isolation is strong but not absolute.
- After logout, an access token can still work for up to 15 minutes.
- Strict checks mean a true claim is sometimes marked unverified. That is the safer mistake.
