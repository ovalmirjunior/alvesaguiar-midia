# lino-r9 · "Só senta se consumir R$ 100?" · script v2
Written 2026-12-22 by STARK (core role, claude-opus-5-6) for the R9 theme that the OP authorized on 2026-12-22 09:01:41 -03. Status: draft, before hold H1. v2 repairs the four findings of the Sol round 1 (reviews/2026-12-22-lino-r9-script-sol-r1-REV.md). Tags FACT / HYPOTHESIS / OPINION.

## 1. Story
- Protagonist: João, never on screen; the viewer sees his table. Place: a beach bar at the end of the day. Problem: a sign asks for a minimum spend of R$ 100 per person, and he orders one water.
- Turn: Seu Lino says that the charge is forbidden. Action: pay for what you consumed, ask for the receipt, photograph the sign, go to the Procon.
- Pictures: only code-made scenes, the desk kit v3 (objects) and Seu Lino in code. No Flow clip, so the OP makes no take by hand. The step of reels-queue.md that checks the Flow prompts and counts the redone takes has no object in R9.

## 2. Lines (PT-BR, byte-exact)
| # | voice | line | words | picture | on screen |
|---|---|---|---|---|---|
| h | narrator as the waiter (off-screen) | Só senta se consumir cem reais. | 6 | S1: the table stand and a glass of water, warm light, slow push-in | hook plate "Só senta se" (white) / "consumir R$ 100?" (yellow) from frame 0; the stand says "CONSUMAÇÃO MÍNIMA / R$ 100 / por pessoa" |
| c | narrator | João pediu só uma água. Mas veio a conta: noventa e quatro reais de diferença. | 15 | S2: the bill slides in; the pen circles "R$ 94,00" on "noventa" | bill: "1 água R$ 6,00", "Diferença da mínima R$ 94,00", "TOTAL R$ 100,00" |
| t | narrator | Seu Lino avisa: essa cobrança é proibida. | 7 | L1: Seu Lino looks into the lens and raises the index finger on "avisa" | card "COBRANÇA PROIBIDA" |
| n1 | narrator | No Ceará, uma lei estadual proíbe a consumação mínima. | 9 | S3: the law sheet lands on the table; a marker highlights the words "consumação mínima" | card "PROIBIDA NO CEARÁ" / "Lei estadual nº 16.195/2016, art. 1º" |
| n2 | narrator | E no Brasil todo, o Código de Defesa do Consumidor trata isso como prática abusiva. | 15 | L2: Seu Lino, one slow nod | card "PRÁTICA ABUSIVA" / "CDC, art. 39, I" |
| n3 | narrator | Então pague só o que consumiu, peça a nota e fotografe o aviso. | 13 | S4: the pen strikes out "Diferença da mínima"; the receipt slides in; a camera viewfinder (our overlay) frames the stand on "fotografe" and the picture holds still, with no flash | one short text per action: "pague o consumo" / "peça a nota" / "foto do aviso"; then, for the last second, "Insistiram?" / "Procure o Procon." |
| cta | narrator | Mande para quem vai à praia neste fim de ano. | 10 | L3: Seu Lino lowers the hand and smiles with his mouth closed | card "Mande para quem" / "vai à praia" |
| end | none | none | 0 | end card v2 | label "DIREITO DO CONSUMIDOR"; headline "Consumação mínima" / "é prática" / "abusiva."; then the fixed texts of the Reel template (marca-v2.json, card 2): "ALVES AGUIAR ADVOCACIA", "Valmir Aguiar", "OAB/CE 33.267", "alvesaguiar.adv.br" and "Personagens e situação fictícios, criados para fins educativos. Conteúdo informativo. Não substitui a análise de um caso concreto." |
- Words: 75. At 2.9 words per second the voice lasts 25.9 s; with an end card of 2.5 s and the pauses the Reel lasts about 29 s (HYPOTHESIS until the voice exists).
- Every mouth on screen stays closed: the narrator speaks all lines.

## 3. Legal ties (FACT: read on 2026-12-22; URLs and times in scratch/lino-r9/fontes/urls.txt)
| # | claim | source | words of the source |
|---|---|---|---|
| 1 | n1 and its card | Ceará, Lei nº 16.195, de 28.12.2016 (D.O. 04.01.17), art. 1º; https://www2.al.ce.gov.br/legislativo/legislacao5/leis2016/16195.htm | "Fica proibida a cobrança de quaisquer valores, a título de "consumação obrigatória" ou "consumação mínima" em bares, boates, danceterias, casas de shows, restaurantes e similares no Estado do Ceará." |
| 2 | n2 and its card; end card "é prática abusiva" | CDC, art. 39, I; areas/work/advocacia/biblioteca/leis/cdc.md:285 and :286 | "É vedado ao fornecedor de produtos ou serviços, dentre outras práticas abusivas:" · "I - condicionar o fornecimento de produto ou de serviço ao fornecimento de outro produto ou serviço, bem como, sem justa causa, a limites quantitativos;" |
| 3 | t, n2 and the end card: the rule reaches any establishment, a beach bar included | Decon (MPCE), 2022-06-29; https://mpce.mp.br/decon-autua-12-barracas-de-praias-e-quatro-agencias-de-turismo-em-fortaleza-e-caucaia-em-operacao-ferias/ | "cobrar um valor mínimo para consumação em qualquer estabelecimento é ilegal, já que viola o artigo 39, inciso I, do Código de Defesa do Consumidor (CDC)" |
| 4 | n2 and the end card: the whole country | Federal booklet "A praia é pública", 2026; https://www.gov.br/gestao/pt-br/assuntos/patrimonio-da-uniao/destinacao-de-imoveis/gestao-de-praias/arquivos/2026/cartilha-a-praia-e-publica-2026 | "Exigir consumação mínima ou obrigar o cliente a comprar algo é ilegal e contraria o Código de Defesa do Consumidor (CDC)" |
| 5 | n3 and the text "Insistiram? Procure o Procon." | none | Practical steps, not legal claims |
- HYPOTHESIS: the state law is in force. FACT: the Decon still cited it in 2022, and two searches on 2026-12-22 showed no repeal. The page of the state assembly has no field that says "vigente".

## 4. Not claimed
- That an entrance fee is forbidden: art. 1º, § 1º of the state law allows an entrance fee that is not tied to consumption. The caption says it.
- Any fine, refund, double refund or result; that the photo or the receipt is required; anything about a rented chair or umbrella, a cover charge or a service fee.
- CDC art. 39 does not use the words "consumação mínima". The caption does not say that it does.

## 5. OAB self-check (the writer's check, not a review)
- No fee or service of the office. The amounts are the bill of the story.
- No result, promise, victory or comparison. No real bar is named; the characters are fictional.
- No "sempre", "todas", "garantido", "nunca". The send-ask names people who go to the beach, not people who need a lawyer.
- Name and OAB number only on the end card, with the disclaimer. The place and the fonts are those of the Reel end card that the OP approved on 2026-12-16 12:38 -03 ("marca ok, selo 1, card 2").
- Dates: "neste fim de ano" fits only a post up to 2026-12-31.

## 6. Hook options for hold H1
- H01 (in the script): plate "Só senta se consumir R$ 100?" · voice "Só senta se consumir cem reais."
- H02: plate "Uma água: R$ 100" · voice "Uma água por cem reais? Foi a consumação mínima."
- H03: plate "Consumação mínima é proibida?" · voice "Consumação mínima: você é obrigado a pagar?"
OPINION: H01 is the strongest, because the conflict is in the first sentence and the sign shows it with no explanation.
