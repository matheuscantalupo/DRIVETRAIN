# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

## [1.0.3] - 2026-12-06

### Adicionado
- Exibição completa da **Relação de transmissão** resultante da combinação selecionada de **Coroa** e **Pinhão** (ex.: `Relação de transmissão: 4,545 : 1 (50/11)`) na área de resultados da calculadora, junto ao desenvolvimento.

### Corrigido
- Correção da exibição do ícone do aplicativo na dock/painel do Linux após a abertura do AppImage: inclusão dos ícones PNG nos recursos embutidos (`extraResources` / `app.asar`), carregamento explícito via `nativeImage` na `BrowserWindow` (`win.setIcon`), definição de `desktopName` em `package.json` (`com.matheuscantalupo.drivetrain.desktop`) e habilitação de `linux.syncDesktopName: true` para alinhar `StartupWMClass` e `app_id` em sessões X11 e Wayland.
- Empacotamento atualizado dos artefatos de distribuição (`Drivetrain-1.0.3-x86_64.AppImage`, `Drivetrain-1.0.3-source.zip` e `Drivetrain-1.0.3-SHA256SUMS.txt`).

## [1.0.2] - 2026-12-05

### Alterado
- Substituição dos seletores incrementais (`−` / `+` e campo numérico) de **Coroa** (`20` a `130` dentes, padrão `50`) e **Pinhão** (`9` a `52` dentes, padrão `11`) por sliders horizontais GNOME/Adwaita compartilhando o componente reutilizável `AdwaitaSlider`.
- Atualização contínua e imediata durante o arraste dos quatro seletores (Coroa, Pinhão, Cadência e Velocidade), refletindo em tempo real na relação, desenvolvimento, `Vmax` dinâmico e geometria/animação vetorial da transmissão.
- Padronização dos artefatos de distribuição (`Drivetrain-1.0.2-x86_64.AppImage`, `Drivetrain-1.0.2-source.zip` e `Drivetrain-1.0.2-SHA256SUMS.txt`).

## [1.0.1] - 2026-12-05

### Alterado
- Substituição da entrada numérica por sliders horizontais GNOME/Adwaita nos modos **Velocidade** (`0` a `300 RPM`, passo de `1 RPM`) e **Cadência**.
- Correção da lógica de limite superior do modo **Cadência**: a velocidade máxima selecionável agora é dinâmica (`Vmax` correspondente exatamente a `300 RPM` na relação de transmissão e circunferência de pneu atuais), sem teto fixo artificial.
- Passos discretos de `0,5 km/h` com alcance exato do valor máximo físico `Vmax` no fim da barra, exibição da legenda discreta `Máximo nesta configuração: {Vmax} km/h (300 RPM)` e ajuste automático da velocidade selecionada quando alterações de coroa, pinhão ou pneu reduzem `Vmax`.
- Padronização do arquivo de verificação criptográfica para `SHA256SUMS.txt` no empacotamento `Drivetrain-1.0.1-x86_64.AppImage`.

## [1.0.0] - 2026-12-05

### Adicionado
- Janela única no padrão GNOME / Adwaita com suporte aos temas claro, escuro e preferência do sistema.
- Configuração completa da transmissão: coroa (20 a 130 dentes), pinhão (9 a 52 dentes), catálogo offline de pneus por modalidade (Estrada, Gravel, MTB 29"/27,5"/26", Urbana e passeio) e comprimento do pedivela (150 a 200 mm).
- Calculadora instantânea bidirecional nos modos **Velocidade** (RPM → km/h) e **Cadência** (km/h → RPM), aceitando vírgula e ponto decimal com formatação pt-BR.
- Animação vetorial realista em SVG + `requestAnimationFrame` com dentes proporcionais ao passo de 12,7 mm, elos individuais de corrente ao longo das tangentes e arcos de contato, sincronia angular pela relação de transmissão, diâmetro de roda por circunferência e braço de pedivela proporcional.
- Persistência local em `localStorage` (navegador) e diretório XDG via Electron (`app.getPath('userData')/settings.json`).
- Sistema de doações voluntárias via Pix estático (padrão BR Code / EMV com CRC16-CCITT-FALSE e geração offline de QR Code).
- Estrutura completa para empacotamento Linux `x86_64` AppImage (`Drivetrain-1.0.0-x86_64.AppImage`), arquivo `.desktop` para Gear Lever e workflows de CI/Release no GitHub Actions.
