# Sistema de Doações Voluntárias — Pix (BR Code / EMV)

O **DRIVETRAIN** disponibiliza apoio voluntário por meio de **QR Code Pix estático**, gerado inteiramente offline conforme o padrão **BR Code / EMV** do Banco Central do Brasil.

## Dados configurados (`src/config/pix.ts`)

- **Chave Pix**: `dc81880d-4bc4-43b8-bf05-9c6ddcaaeea1`
- **Recebedor na interface**: `MATHEUS ANTONIO DA SILVA CANTALUPO`
- **Nome de estabelecimento no payload (Tag 59)**: `MATHEUS CANTALUPO`
- **Cidade (Tag 60)**: `RIO DE JANEIRO`
- **País (Tag 58)**: `BR`
- **Moeda (Tag 53)**: `986` (BRL)
- **Identificador de transação (Tag 62.05)**: `***`
- **Valor (Tag 54)**: omitido (valor livre definido pelo pagador)

## Estrutura do payload e CRC16

O gerador `buildStaticPixPayload()` em `src/utils/pixPayload.ts` monta os campos TLV na ordem oficial (`00`, `26`, `52`, `53`, `58`, `59`, `60`, `62`, `6304`) e calcula o checksum **CRC16-CCITT-FALSE** (`polinômio 0x1021`, `valor inicial 0xFFFF`) sobre toda a sequência terminada em `6304`.

A imagem do QR Code exibida na janela de doação é renderizada localmente em SVG a partir exatamente da mesma string disponibilizada pelo botão **COPIAR PIX COPIA E COLA**.
