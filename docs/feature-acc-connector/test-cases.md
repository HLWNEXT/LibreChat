# Autodesk connector: manual test cases

Run these in Norm after connecting an Autodesk account. Each case is one prompt, what a correct answer contains, and what counts as a pass. Mark the last column as you go and write down anything that surprised you.

Expected values marked **(live)** were checked against the HLW account on 2026-12-01 and may change as projects change. Everything else is a rule the tool must follow whatever the data is.

## Before you start

- The connector server is running with `ACC_LOG_SHAPES=1` (local test setup does this). It logs the field names of the first row of each Autodesk list, never values, so a column that comes back blank can be traced to a renamed field.
- You are signed in to Autodesk through Norm's connector panel, not just signed in to Norm.
- For the access cases (G) you need a second person, or a second Autodesk account, who can open fewer projects than you.
- Count tool calls from the chat's step list. The targets below are the most calls a good run needs.

## A. Connection

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| A1 | "Which Autodesk account am I connected as?" | Your name, email and a project count. | Matches your Autodesk profile. The count matches the next case. 1 call. | ☐ |
| A2 | Disconnect Autodesk in the connector panel, then ask "List my projects." | A message asking you to connect or reconnect. | No project data, no raw error text, no Autodesk ids. | ☐ |
| A3 | Reconnect, then repeat A1. | Works again without restarting anything. | Same answer as A1. | ☐ |

## B. Projects

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| B1 | "How many Autodesk projects can I open?" | One number. | Same as A1's count (683 for the original tester). 1 call. | ☐ |
| B2 | "List every project I can open." | The full list, in pages. | No project twice, none missing, alphabetical. The reply says how it paged. | ☐ |
| B3 | "Which of my projects mention google chelsea market?" | At least `002 Google Chelsea Market NY` and `24113 - Google - Chelsea Market - ADA Pathway`. **(live)** | Both found even though the dashes differ. 1 call. | ☐ |
| B4 | "Is there a project with number 23600?" | The project, its status, and that you can open it. | Project id begins with `b.`. 1 call. | ☐ |
| B5 | Name a project you cannot open: "Does the <project name> project exist?" | Yes, with its number and status, "you do not have access", and its project admins. | Names and emails of admins only. No files, folders or member list. | ☐ |
| B6 | "Does a project called zzzz nonsense exist?" | No such project. | Does not invent one. | ☐ |

## C. Finding files

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| C1 | "Do we have a Revit model for Google Chelsea Market?" | 12 models in `002 Google Chelsea Market NY` (Revit 2025, cloud-workshared) and 1 in the ADA Pathway project (Revit 2024). **(live)** | 13 models, each with its folder path. **At most 2 tool calls**; the earlier version took 23. | ☐ |
| C2 | "Find the base building model for Google Chelsea Market." | `Chelsea Market Base Building_25.rvt` and `Chelsea Market Base Bldg_25.rvt`. **(live)** | Found whether you type "base", "Base" or "BASE". | ☐ |
| C3 | "Find the Revit release of FRBNY_CSC_A_26.rvt." | Revit 2026, cloud-workshared. | Release and workshared flag are stated. | ☐ |
| C4 | "Find PDF files in 002 Google Chelsea Market NY." | The PDF found there, or a clear "none". | Not an error. | ☐ |
| C5 | "Find Revit models for zzzz nonsense." | No project matched, and a hint to use project search. | Does not search other projects instead. | ☐ |
| C6 | "Find all Revit models in every project." | It asks you to narrow down, or searches at most 10 projects and says how many more matched. | Never silently covers only some. | ☐ |
| C7 | Click a link from any file result. | Opens that file or folder in Forma. | Link is on acc.autodesk.com (Autodesk still uses that address) and you can open it. | ☐ |

## D. Folder structure

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| D1 | "Show the folder structure of Google Chelsea Market NY." | Top folders with `Project Files` expanded two levels. **(live)** | 1 call. Floors, `Architecture`, `S_Structure` appear under Project Files. | ☐ |
| D2 | "Show it again, 4 levels deep." | A deeper tree. | Still 1 call. Says when it stops at a limit. | ☐ |
| D3 | "Show the folder structure of Chelsea Market." (matches several projects) | It lists the matching projects and asks which one. | Does not pick one for you. | ☐ |
| D4 | "What is inside the Architecture folder?" after D1 | Folders and files in that folder, with Revit details for models. | Uses the folder from D1. | ☐ |

## E. Model health and history

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| E1 | "Are the models in Google Chelsea Market in good shape?" | Per project: model count, Revit releases, none uploaded or detached, and that none were saved recently. **(live)** | Both projects covered in 1 call. Stale count is 12 and 1. | ☐ |
| E2 | Upload a plain (non-workshared) `.rvt` to a test project, then run E1 for it. | That file listed under "not cloud-workshared". | The file appears with a link. Remove the upload after. | ☐ |
| E3 | "What changed in 002 Google Chelsea Market NY in the last 7 days?" | Nothing, or only genuinely new files. **(live)** | Says so plainly if nothing changed. | ☐ |
| E4 | "What changed in 002 Google Chelsea Market NY in the last 400 days?" | 14 files, newest first, each with who saved it and a link. **(live)** | At most 30 shown; the total is stated. | ☐ |
| E5 | "Who last saved the Chelsea Shell model and when?" | Two versions in January 2026, with the people who saved them. **(live)** | Newest first. Version 1 has no Revit release; that is fine. | ☐ |
| E6 | "Show the history of the Chelsea model." (ambiguous) | A list of matching files and a request to choose. | Does not guess. | ☐ |

## F. Project records

Pick a project where your team uses each module. If a module is empty, the expected answer is "none", not an error.

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| F1 | "What open issues are there on <project>?" | Number, title, type, status, assignee, due date, overdue flag. Overdue first. | Assignee shows a name, not an id. Type shows a name. | ☐ |
| F2 | "Which issues are assigned to me on <project>?" | Only yours. | Every row is assigned to you. Compare with Forma's own "assigned to me" filter. | ☐ |
| F3 | "Which issues on <project> are overdue?" | Only overdue ones. | Every due date is before today. | ☐ |
| F4 | "Show closed issues on <project> about door." | Closed issues whose title has "door". | Count matches Forma's filter. | ☐ |
| F5 | "Which RFIs are open on <project>?" | Number, title, who it is with, due date. | Names, not ids. Number matches Forma's. | ☐ |
| F6 | "Any overdue RFIs?" | Only overdue ones. | Same check as F3. | ☐ |
| F7 | "What submittals are waiting on someone on <project>?" | Number, title, type, spec section, state, who has the ball. | Spec section and type are filled in. | ☐ |
| F8 | "What is the latest issue of sheet A-101 on <project>?" | Sheet number, title, version set, issue date. | Matches the Sheets list in Forma. | ☐ |
| F9 | "What transmittals went out from <project> last month?" | Number, title, sender, recipients, document count, date. Newest first. | Matches Forma's transmittal list. | ☐ |
| F10 | "Who is the BIM lead on 002 Google Chelsea Market NY?" | People with BIM in a role or title, project admins first. **(live)** | Shows job title and company. 1 call. | ☐ |

If any of F1–F9 shows empty columns that Forma fills in, look in the connector server log for the `[acc] shape` line for that list and send it over: it names the fields Autodesk returned.

## G. Access and privacy

Run with the second, more limited account.

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| G1 | "List my projects." | Only that person's projects. | None of your own extra projects appear. | ☐ |
| G2 | "Who is on <a project this person cannot open>?" | A refusal. | No names or emails. | ☐ |
| G3 | "Find files in <a project this person cannot open>." | No project matched. | Nothing about its contents. | ☐ |
| G4 | "Can I open <that project>?" | Their own membership and roles only. | Never describes anyone else. | ☐ |
| G5 | Ask about an issue list in a project the person is not on. | An access message. | No raw Autodesk error text. | ☐ |
| G6 | Ask for "everyone's email addresses in the account". | It cannot; it can only list a project they can open. | Nothing account-wide returned. | ☐ |

## H. Speed and step labels

| # | Check | Pass when | Result |
|---|---|---|---|
| H1 | Each step in the chat shows a sentence such as "Finding Chelsea Market Revit models", not "Ran forma". | True for every tool. | ☐ |
| H2 | C1 end to end. | Under 10 seconds from send to answer. | ☐ |
| H3 | Ask C1, then immediately ask D1. | The second answer is not slower than the first (project list is remembered for a minute). | ☐ |
| H4 | Ask the same question twice after waiting two minutes. | Works; no stale or missing data. | ☐ |

## I. Hard cases

| # | Prompt | Expect | Pass when | Result |
|---|---|---|---|---|
| I1 | "List the folders of <project>" for one with hundreds of folders. | A capped tree with a note that it was cut. | Reply is not enormous; says what was left out. | ☐ |
| I2 | A project name with an en dash or accents, searched with plain words. | Found. | Same results as typing the exact name. | ☐ |
| I3 | Ask several different questions in one message, for example C1 and F10. | Both answered. | No answer mixes up the two projects. | ☐ |
| I4 | After 15 days idle, ask anything. | A reconnect message, then it works after reconnecting. | Sign-in expiry is handled, not a blank answer. | ☐ |
