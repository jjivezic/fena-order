# AI-assisted development

AI wrote the code; I wrote the rules, approved every plan and checked the result.
The point of the setup was that the agent never had to invent a convention: it was
told the structure, then held to it.

## The loop

1. **Rules first, once.** Before any feature: what the server and the client must
   follow — architecture, folder structure, the error contract, how a state change
   is allowed to happen, what must never reach a handler. Written once in
   [`AGENTS.md`](../AGENTS.md) (general, reusable in another project) and
   [`.github/instructions/`](../.github/instructions) (this repo: server, client,
   tests), so every session starts from the same baseline instead of re-deciding it,
   no matter which model is answering.
2. **Brief the feature.** The requirement is handed over with its context: what it
   touches, the acceptance criteria, the data involved.
3. **Plan, then approve.** The agent proposes a plan — files, order of work, the
   check that proves each step — and stops. I read it, correct what is wrong, and
   only then let it write code.
4. **Implement.** The plan is executed step by step, each step proven by a command:
   typecheck, test, build, a real request.
5. **Review by a second agent.** A fresh session reviews the result against the plan
   and the rules. It does not know how the code came to be, which is exactly why it
   can still see the mistake.
6. **Correct with targeted prompts.** Findings go back as short prompts naming the
   file and the rule, not as "fix it".

