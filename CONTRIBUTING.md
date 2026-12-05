# Contribuindo com o DRIVETRAIN

Obrigado pelo interesse em contribuir com o **DRIVETRAIN**.

## Diretrizes do projeto

- Mantenha o foco exclusivo na finalidade principal: cálculo de velocidade e cadência de bicicletas com animação vetorial da transmissão.
- Não adicione recursos fora do escopo (GPS, histórico de treinos, telemetria externa, contas de usuário ou APIs remotas).
- Preserve o funcionamento 100% offline.
- Siga as diretrizes visuais do GNOME Human Interface Guidelines (Adwaita).

## Fluxo de desenvolvimento

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Execute a verificação de tipos e os testes automatizados:
   ```bash
   npm run lint
   npm test
   ```
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
4. Antes de abrir um Pull Request, garanta que `npm run lint`, `npm test` e `npm run build` concluam sem erros.
