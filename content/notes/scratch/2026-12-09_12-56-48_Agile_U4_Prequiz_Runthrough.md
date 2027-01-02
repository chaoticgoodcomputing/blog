# PMI ACP: U4 Prequiz Results Runthrough

- Page: https://blog.chaoticgood.computer/content/notes/scratch/2026-12-09_12-56-48_Agile_U4_Prequiz_Runthrough
- Author: Spencer Elkington
- Published: 2026-12-09
- Updated: 2026-12-15
- Tags: economics/management, engineering, projects/agile-cert, horticulture/seasons/stamps, writing/fragments, reading/web

---

Alright, going through what I got wrong on the prequiz:

1.  Daily coordination meeting, a critical third-party API has become unrelaible. Next step?

-   I answered “document the issue in a risk log”, thinking about it from a [risk-adjusted backlog](https://blog.chaoticgood.computer/content/notes/scratch/2026-11-30_16-29-38_U2L3) to think “is this something we need to address immediately?”/“is this truly the highest priority?”
-   Correct answer was “Immediately start developing fallback-mechanism solutions in case the service continues to be unreliable”
-   I do actually disagree with this, and I think prior modules would disagree with it as well. I suppose the wording of the question about “critical” might seem to warrant the fire, but if it was *critical* critical, then the risk-weighted backlog would/should put resolution in the highest priority bucket. The “immediate” (implying bypassing the priority chart) is a huge red flag. Like, I get where they’re coming from, but I think that the answer is likely too reactionary.

2.  Agile time often interrupted by other departments requesting help on unrelated issues

-   This one hurts in my soul. This was a real tricky thing to navigate when I was at M Science.
-   I answered “redirect all queries from other departments to team’s scrum master”
-   Correct answer was “Establish a service desk function where another dedicated team handles these queries
-   I would… also probably disagree with this, although I do get the correct answer. I’m probably coming at this from too much of a spread-too-thin, no-ability-to-request-new-headcount perspective. As an engineer, the constraint I was applying here is “This problem must adhere to the current org structure”, in which redirecting queries to the team’s scrum master for prioritization and estimation would be my answer.
-   Now that I think about it a bit more, I do actually disagree with this. One of the lean principles is to minimize handoff, in which a service desk would *definitionally* be a handoff. If work is required of a team, and the scrum master is the one handling the backlog for that team, I do actually think they ought to be the one intercepting and triaging those requests.
-   Maybe the load-bearing phrase here is “unrelated issues”. In my mind, this scenario reads as “As an engineer, my highest current priority is working on deployments, but stakeholders are reaching out to me directly for updates to KPIs” (which is a real scenario that I may or may not currently be in), where perhaps “unrelated” truly means “unrelated to the project” (e.g. I am an engineer working on deployments and somebody is asking me to fix their printer).

3.  Team faces delays due to dependencies between tasks. A significant portion is WIP and remains unfinished by the end of each sprint. How to visualize and address?

-   I answered “Requirement traceability matrix”
-   Correct answer was Kanban board
-   Yeah, I got this one straight-up incorrect by assuming the answer for the unit was the one answer that I assume will be covered in this unit.
-   I do legitimately think, at the end of this course, it’d be good to put together an “Artifacts” portion for all of the “physical” toolings and processes that have been mentioned in this course. I’m picturing this in the same way that I’d picture, say, [Refactoring Guru](https://refactoring.guru/design-patterns)’s catalog/visualization of software design patterns. Like… an agile design patterns catalog.

4.  Sprint review, stakeholders are giving feedback on a recent feature not meeting their expectations. How to address?

-   My answer was “Discuss the feedback in the retro and adjust development/feedback process for future sprints
-   Answer was “Conduct a team meeting after the review to understand the feedback and create new user stories
-   Yeah, I can see how I was incorrect on this one. I think I understood it on principal, and the axis of misunderstanding was “did this miss the bus?”. That is to say; what should be brought up immediately, versus what should wait for the next meeting iteration. I was assuming that the “understand the feedback and create new user stories” should/would happen as part of retro, while this is prescribing a meeting debrief immediately after-the-fact rather than “hanging” the review on the retro.
-   “Miss the bus” does classify a number of my own misunderstandings, probably from coming at this from the POV of an engineer who has worked on these types of teams: what problems are important enough to schedule an interrupt (cast at instant speed!) during the normal sprint cadence? This one is a bit iffy, since “sprint review” and “sprint retro” are… an unclear distinguishing label. I’m not sure if “review” is just a beat in the rhythm that I’m not remembering at the moment.

5.  Agile team using Kanban, CTO wants regular updates on how effectively a team is reducing waste and improving flow. Which metric is most appropriate?

-   I answered “Story points burndown”
-   Correct answer was “Cumulative flow diagram”
-   I was definitely coming at this from a derivative velocity, e.g. if velocity is going up, then waste is going down”. I can see the merit of CFD, although CFD is (in my opinion) a bit more qualitative than quantitative, which doesn’t seem like a *great* fit for the “metric” flag in the question. This may be because I am, at the present moment, working on tests and proofs in the background.
-   This does go back to the artifact bit, since this would be a question best answered by a more agile pattern-based study approach (see all the available artifacts, what they’re typically for, what they’re typically not for”

6.  Agile team frequently waiting or feedback, delaying progress. What strategy to be implemented to enhance collaboration and reduce delays?

-   I answered “Schedule all feedback sessions at the end of the sprint to expedite completion”
-   Correct answer was “Request that the customer allocate a dedicated representative to work closely with the team”
-   Yeah, this one was… not a *guess*, but it was a close “which can be ruled out” between my answer and the right answer. This came from experience getting rebuffed, as an engineer, when requesting these types of things, so this is more of a “me” problem than anything else.

So, end-of-quiz: I think it’d be helpful to have an agile patterns/artifacts guide. I’m a big ol’ fan of design patterns.

⇐ [PMI ACP: U4 Prequiz Results](https://blog.chaoticgood.computer/content/notes/scratch/quicknotes/2026-12-09_12-56-29_Agile_U4_PreQuiz)
