# Arquitetura Geométrica e Animação da Transmissão

A visualização animada do **DRIVETRAIN** é construída diretamente em **SVG + JavaScript (`requestAnimationFrame`)**, sem vídeos, GIFs ou motores 3D.

## 1. Geometria das engrenagens

Com passo padrão de corrente de bicicleta $p = 12{,}7\text{ mm}$ ($1/2\text{"}$), o raio primitivo de qualquer roda dentada com $N$ dentes é:

$$r = \frac{p}{2 \cdot \sin(\pi / N)}$$

A função `buildSprocketPath(N)` em `src/animation/drivetrainGeometry.ts` gera exatamente $N$ dentes com perfil de raiz, flancos curvos e ponta chanfrada em torno de $r$.

## 2. Roda traseira e pneu

A partir da circunferência nominal $C$ (em milímetros) do pneu selecionado:

$$R = \frac{C}{2\pi}$$

A espessura visual do pneu considera a largura nominal informada no catálogo `src/data/tyres.json`, mantendo a proporção entre rodas de 20", 26", 27,5", 700C e 29".

## 3. Trajeto fechado da corrente e elos individuais

Com eixo traseiro em $(0, 0)$ e movimento central em $(L_{\text{cs}}, 0)$:

- Calcula-se o ângulo de tangência externa $\alpha = \arccos\left(\frac{r_p - r_c}{L_{\text{cs}}}\right)$.
- O laço fechado é composto por:
  1. Trecho tangente superior (pinhão → coroa).
  2. Arco de contato horário na coroa ($-\alpha$ até $+\alpha$).
  3. Trecho tangente inferior (coroa → pinhão).
  4. Arco de contato horário no pinhão ($+\alpha$ até $2\pi - \alpha$).
- A função `sampleChainPathAtDistance(geometry, s)` posiciona cada elo alternado (placa interna e placa externa em oito) por comprimento de arco contínuo, evitando lacunas ou saltos durante toda a rotação.

## 4. Sincronia angular e desempenho

- Coroa e pedivela giram exatamente à cadência selecionada ($\text{RPM}_{\text{pedivela}}$).
- Pinhão traseiro e roda giram a $\text{RPM}_{\text{roda}} = \text{RPM}_{\text{pedivela}} \cdot \frac{Z_c}{Z_p}$.
- O loop `requestAnimationFrame` atualiza exclusivamente atributos `transform` via referências DOM diretas (sem re-renderizações React por quadro), pausa automaticamente quando a aba/janela fica oculta (`visibilitychange`) e respeita `prefers-reduced-motion: reduce`.
