# Architecture comparison

Ratings are our judgement from the evidence cited: ●●● strong, ●● fair, ● weak. Published scores come from different benchmarks and are not comparable across rows.

| | Generalises | Reaction | Memory | Training need | GPU at run time | Fits run time | Adapts to hidden games | Complexity |
|---|---|---|---|---|---|---|---|---|
| **A** Pure VLM per action | ●●● | ● | ●● | none | high | yes | ●● | low |
| **B** CNN/ViT + light policy | ● | ●●● | ● | heavy | low | yes | ● | medium |
| **C** Fast controller + planner | ●●● | ●●● | ●●● | none | high | yes | ●●● | high |
| **D** Model-based + online identification | ●● | ●●● | ●● | low | low to medium | yes | ●●● if perception works | high |
| **E** RL with transferable skills | ● to ●● | ●●● | ● | very heavy | low to medium | yes | ● | high |
| **F** Neuro-symbolic hybrid | ●●● | ●●● | ●●● | none | medium | yes | ●● to ●●● | high |
| **G** World-model predictive control | ● | ●● | ●● | very heavy | high | doubtful | ● | very high |
| **H** Mixture of experts with routing | ●● | ●●● | ●● | medium | high (several models) | tight | ●● | very high |

## Evidence by option

**A. Pure VLM.** The Gemma starter scores ≈0.09. AutoPILOT's per-action baseline loses about 30 points of success to the code-writing version with the same model. Good for turn-based games only.

**B. Light policy.** No training data exist for the hidden games. A no-model reflex scored 0.004 on hidden games.

**C. Hierarchy.** Best supported: AutoPILOT, ViCoR, *Think Offline* and all strong public notebooks. The weakness is the *quality* of the controllers, not the idea.

**D. Online identification.** PlaySmith shows that pixel-to-code dynamics models can work on 2D browser games, given offline construction time. Within one live 10-minute episode it is unproven. Useless without reliable object tracking.

**E. RL.** QuickGameBench's clean split shows no transfer (0.117 vs 0.115). Player-1 reports about +3 points. Lumine 2 scored 0.092 here. It is also the costliest option, and we have no approved GPU budget.

**F. Neuro-symbolic.** Code as the policy *is* the neuro-symbolic form of C. It gives inspectable state, rules and tests.

**G. Learned world model.** Ten minutes of play is far too little data for Dreamer-style learning, and a general pretrained video model is too slow for 5 Hz planning.

**H. Mixture of experts.** Routing between *regimes* is cheap and clearly useful. Routing between *several large models* fights for the same 96 GB and lowers throughput. We keep the first and drop the second.

## Decision

**[Rec] C as the skeleton, F as the form of the policy, and D as the component that improves it, with H reduced to regime routing.** Excluded: B, E and G. E stays as a conditional late experiment, with a gate in the roadmap.

What would change this:

| Evidence | New choice |
|---|---|
| Controllers with *oracle* perception and hand-tuned numbers still fail on most dev games | The planner's understanding is the bottleneck. Put effort into A/C reasoning, not D |
| A fine-tuned small policy gains ≥0.03 on ≥15 truly held-out games | Bring E back as the reactive tier |
| A vision model answers in ≤130 ms with quality near the large one | Replace part of the code tier with it |
