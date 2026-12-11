# ما تبقّى من الأدوار (2026-12-10.51, issue #130)

.30 removed the أدواري page and every door to it. This change removes what was left behind it: the role tags the
content carried, the role ranking in the engine, the role cues in the pause, the role notes and role-made commitments in
the projections, and the role vocabulary in the content pipeline. Stored role records are untouched: nothing is
migrated, nothing is deleted, and the app simply never reads them.

## What changes on screen

Nothing, for anyone who never set a role: the same items, in the same order. For someone who did have roles stored,
Explore's set changes, because the role boost that used to reorder it is gone. That is the whole user-visible effect,
and it is the point of the change.

Measured with the engine and the shipped packages from `210a5d4` (before) against this change (after), one fixed
profile (`interests: family, career, islam, health`, `seed 7`, `minutes 15`):

| profile | before (210a5d4) | after | same set and order |
| --- | --- | --- | --- |
| no roles stored | 11 items | 11 items | **yes** |
| `parent` + `worker` stored | 10 items | 11 items | no |

The stored-role profile, before:

```
car-reflection-learning, fam-flooding-break, car-premortem, car-psych-safety, car-goal-setting,
car-deliberate-practice, car-zeigarnik-plan, car-sleep-performance, car-weak-ties, car-parkinsons-law
```

and after:

```
car-reflection-learning, fam-perpetual-problems, car-deliberate-practice, fam-harvard-study, car-premortem,
car-psych-safety, car-goal-setting, fam-four-horsemen, car-zeigarnik-plan, car-sleep-performance, car-weak-ties
```

The role boost used to lift the items whose tag matched a role, and the variety rule then pushed the rest of that topic
out; without it the set is ranked by the interests alone, which is what the person chose.

## What is checked

- `tests/e2e/discovery.js`: the pipeline carries no role vocabulary (`ROLE_TAGS`, `engineRoleTags` are undefined), a
  role tag is not a field any more, and no shipped item carries one.
- `tests/e2e/phase10.js`: one test replaces the two that measured role ranking. It fails on the code before this
  change: the same item scores the same with and without a role tag, a role in the context changes nothing, the engine
  exposes no role vocabulary, and the interests still refuse programming.
- `tests/e2e/projections.js`: a stored role record produces no event and no fact; a check-in counts once a day.
- `tests/e2e/roles-removed.js` (from .30) still passes: the page, the doors and the labels stay gone.
