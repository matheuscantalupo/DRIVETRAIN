# DRIVETRAIN — Bicycle Speed & Cadence

Aplicativo desktop para Linux (**AppImage**) e web offline desenvolvido por **Matheus Cantalupo**, com uma única finalidade: calcular com precisão matemática a velocidade de uma bicicleta em função da cadência de pedalada (**RPM**) ou determinar a cadência necessária para atingir uma velocidade desejada (**km/h**), acompanhado de uma animação vetorial mecânica realista em tempo real.

---

## 1. Objetivo e Funcionalidades

- **Cálculo instantâneo bidirecional por slider horizontal**:
  - **Modo Velocidade**: ajuste a cadência de **0 a 300 RPM** (passo de `1 RPM`) e obtenha a velocidade em **km/h**, sem teto artificial.
  - **Modo Cadência**: ajuste a velocidade desejada de **0,0 km/h** até o limite físico máximo da configuração (**Vmax correspondente a 300 RPM**, passo de `0,5 km/h`) e obtenha a cadência necessária em **RPM**.
- **Parâmetros configuráveis**:
  - **Coroa**: slider horizontal de 20 a 130 dentes, incremento de 1 dente (padrão inicial: 50 dentes).
  - **Pinhão**: slider horizontal de 9 a 52 dentes, incremento de 1 dente (padrão inicial: 11 dentes).
  - **Pneu**: catálogo local pesquisável por modalidade (**Estrada**, **Gravel**, **Mountain Bike — MTB 29", 27,5" e 26"** e **Urbana e passeio**).
  - **Comprimento do pedivela**: medidas comerciais entre 150 mm e 200 mm (padrão inicial: 172,5 mm).
- **Interface GNOME / Adwaita**: janela única sem barras laterais ou abas desnecessárias, com suporte automático a **tema claro**, **tema escuro** e **preferência do sistema**.
- **Funcionamento 100% offline**: nenhum cálculo, consulta de pneu, animação ou QR Code Pix depende de acesso à internet.

---

## 2. Como Utilizar

1. Ajuste o número de dentes da **Coroa** e do **Pinhão** pelos respectivos sliders horizontais (por arraste, clique direto ou setas do teclado).
2. Escolha a medida comercial do **Pneu** na lista pesquisável (por exemplo, `700 × 25C (25-622)`).
3. Selecione o **Comprimento do pedivela** (entre `150 mm` e `200 mm`). Ele atualiza o braço representado na animação sem distorcer os cálculos físicos.
4. Escolha o modo **Velocidade** ou **Cadência** e deslize o controle horizontal para o valor desejado. O resultado e a animação são atualizados automaticamente, e no modo **Cadência** a escala se adapta dinamicamente à velocidade máxima atingível a `300 RPM` na relação e pneu atuais.

---

## 3. Fórmulas Matemáticas e Unidades

Todos os cálculos preservam precisão de ponto flutuante integral nas etapas intermediárias, aplicando arredondamento para **1 casa decimal** apenas na exibição final em formato brasileiro (`pt-BR`).

- **Relação de transmissão**:
  $$i = \frac{Z_c}{Z_p}$$
  onde $Z_c$ é o número de dentes da coroa e $Z_p$ é o número de dentes do pinhão.
- **Desenvolvimento por pedalada** (em metros por volta do pedivela):
  $$D = C \times i$$
  onde $C$ é a circunferência nominal da roda em metros ($C_{\text{mm}} / 1000$).
- **Velocidade** ($\text{km/h}$):
  $$V = \frac{\text{RPM} \times D \times 60}{1000}$$
- **Cadência** ($\text{RPM}$):
  $$\text{RPM} = \frac{V \times 1000}{D \times 60}$$
- **Velocidade máxima dinâmica no modo Cadência** ($\text{km/h}$ a $300\text{ RPM}$):
  $$V_{\max} = \frac{300 \times D \times 60}{1000}$$

---

## 4. Biblioteca de Pneus e Limitações Nominais

O catálogo local em `src/data/tyres.json` reúne medidas comerciais e ETRTO com circunferências de referência provenientes de tabelas técnicas públicas:

- Wahoo Fitness Wheel Circumference Chart
- Schwalbe Tire Dimensions
- Continental Bicycle Tire Dimensions

Quando uma combinação comercial não possui medição publicada nessas tabelas, o aplicativo utiliza a estimativa geométrica:

$$C \approx \pi \times (\text{BSD} + 2 \times \text{largura})$$

Cada pneu indica claramente na interface se o valor é **Referência** ou **Estimativa**. Na prática, pressão de calibragem, largura interna do aro, carga do ciclista e desgaste da banda de rodagem podem alterar levemente o perímetro real de rolagem.

---

## 5. Animação Vetorial da Transmissão

A visualização lateral é gerada dinamicamente em **SVG + JavaScript (`requestAnimationFrame`)**, sem imagens pré-renderizadas, GIFs ou motores 3D.

- **Dentes proporcionais**: o raio primitivo segue $r = \frac{p}{2 \cdot \sin(\pi / N)}$ com passo padrão de corrente $p = 12{,}7\text{ mm}$, desenhando exatamente a quantidade de dentes escolhida para coroa e pinhão.
- **Corrente articulada**: elos internos e externos individuais são distribuídos por comprimento de arco ao longo das tangentes externas e arcos de contato sem lacunas ou saltos.
- **Sincronia real**: a coroa gira exatamente à cadência selecionada; o pinhão traseiro e a roda giram na proporção $\text{RPM}_{\text{roda}} = \text{RPM}_{\text{pedivela}} \times (Z_c / Z_p)$.
- **Roda e pedivela**: o diâmetro externo da roda acompanha $R = C / (2\pi)$, a largura do pneu acompanha a medida nominal e o braço do pedivela acompanha a seleção de 150 mm a 200 mm.
- **Desempenho e acessibilidade**: atualizações diretas por referências DOM (sem re-renderizações React por quadro), pausa automática quando a janela fica em segundo plano e respeito integral a `prefers-reduced-motion`.

Mais detalhes em [`docs/ANIMATION.md`](docs/ANIMATION.md).

---

## 6. Tecnologias e Arquitetura

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (tokens GNOME / Adwaita).
- **Desktop**: Electron (com `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) + Electron Builder (Linux `x86_64` AppImage).
- **QR Code offline**: `qrcode` + gerador local BR Code / EMV com CRC16-CCITT-FALSE.
- **Estrutura de pastas**:
  - `src/calculations/` — motor matemático puro.
  - `src/animation/` — geometria vetorial de engrenagens, roda e corrente.
  - `src/components/` — componentes GNOME/Adwaita e canvas SVG.
  - `src/data/` — banco de pneus (`tyres.json`) e opções de pedivela.
  - `src/storage/` — persistência local e ponte Electron XDG.
  - `src/config/` e `src/utils/` — metadados, Pix BR Code e CRC16.
  - `electron/` — processo principal (`main.cjs`) e preload seguro (`preload.cjs`).
  - `build/` — ícones e metadados `.desktop` para Linux / Gear Lever.
  - `tests/` — suíte automatizada (`node:test`).

---

## 7. Execução Local e Testes

```bash
# Instalar dependências
npm install

# Executar verificação de tipos TypeScript
npm run lint

# Executar todos os testes automatizados (matemática, geometria e Pix)
npm test

# Iniciar pré-visualização web em http://localhost:3000
npm run dev
```

---

## 8. Compilação do AppImage (Linux x86_64)

Em uma máquina Linux `x86_64` com Node.js 20+ e dependências padrão de build:

```bash
chmod +x scripts/build-appimage.sh scripts/generate-checksums.sh
./scripts/build-appimage.sh
```

O script verifica tipos, executa os testes, compila o frontend, instala `electron` e `electron-builder` caso ainda não estejam presentes e gera em `release/`:

- `Drivetrain-1.0.3-x86_64.AppImage`
- `Drivetrain-1.0.3-SHA256SUMS.txt`

---

## 9. Integração ao GNOME com Gear Lever

1. Baixe o arquivo `Drivetrain-1.0.3-x86_64.AppImage`.
2. Abra o aplicativo **Gear Lever** no Linux (Fedora, Bazzite, Ubuntu etc.).
3. Arraste o arquivo `.AppImage` para dentro do Gear Lever e clique em **Move to app menu** / **Unlock**.
4. O Gear Lever reconhecerá automaticamente o ícone, a categoria `Utility`, o arquivo `.desktop` (`com.matheuscantalupo.drivetrain.desktop`) e o `StartupWMClass=com.matheuscantalupo.drivetrain`.

### Localização dos dados persistentes

No aplicativo desktop Linux, as configurações do usuário são salvas em formato JSON fora da montagem temporária do AppImage, respeitando o padrão XDG:

- `$XDG_CONFIG_HOME/drivetrain/settings.json` (normalmente `~/.config/drivetrain/settings.json`).

Assim, ao substituir ou atualizar o AppImage pelo Gear Lever, suas configurações permanecem preservadas.

---

## 10. Publicação no GitHub (Passo a Passo para Iniciantes)

Você não precisa ter conhecimento prévio do GitHub para publicar e gerar o AppImage automaticamente na nuvem:

1. **Baixe o código-fonte**: caso esteja no Google AI Studio, exporte o projeto em **Code → Export → Download as ZIP** e extraia os arquivos em uma pasta do seu computador.
2. **Crie uma conta no GitHub** (caso ainda não possua) e acesse: [https://github.com/new](https://github.com/new).
3. **Crie um repositório vazio**: dê o nome `drivetrain` (ou outro de sua preferência), mantenha sem README/licença iniciais para evitar conflitos e clique em **Create repository**.
4. **Envie os arquivos pelo terminal** dentro da pasta extraída:
   ```bash
   git init
   git add .
   git commit -m "Versão 1.0.3 do DRIVETRAIN"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
   git push -u origin main
   ```
5. **Gere o AppImage automaticamente via GitHub Actions**:
   ```bash
   git tag v1.0.3
   git push origin v1.0.3
   ```
   O workflow `.github/workflows/release-linux.yml` será disparado automaticamente, executará todos os testes, compilará o `Drivetrain-1.0.3-x86_64.AppImage`, calculará o `Drivetrain-1.0.3-SHA256SUMS.txt` e publicará ambos na aba **Releases** do seu repositório.

### Atualização do aplicativo

Para lançar uma nova versão no futuro: atualize a versão em `package.json`, `package-lock.json`, `src/config/appInfo.ts` e `CHANGELOG.md`, faça commit na branch `main` e crie uma nova tag (ex.: `git tag v1.0.4 && git push origin v1.0.4`).

---

## 11. Apoio Voluntário — Pix

No menu do aplicativo (**Apoiar o desenvolvimento**) está disponível a janela **APOIE O DRIVETRAIN** com QR Code Pix estático gerado localmente:

- **Recebedor**: `MATHEUS ANTONIO DA SILVA CANTALUPO`
- **Chave Pix**: `dc81880d-4bc4-43b8-bf05-9c6ddcaaeea1`
- **Cidade**: `RIO DE JANEIRO`

Nenhuma funcionalidade do aplicativo é bloqueada ou condicionada a doações.

---

## Licença

Distribuído sob a licença **MIT**. Consulte [`LICENSE`](LICENSE).
