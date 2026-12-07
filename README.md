# Extração de dados de notas fiscais

API REST (AdonisJS 7 + PostgreSQL) que lê PDFs de notas fiscais, extrai os dados da **camada de texto** do PDF e os persiste separados por CNPJ/CPF do emitente. Inclui páginas Inertia/React para validar os dados. Plano, decisões e critérios de aceite: [`PLANO.md`](PLANO.md).

**Escopo deliberado:** só o que o parser consegue ler. Sem IA e sem heurística para exceções. A camada de texto é sempre a primeira escolha; PDF de layout desconhecido (`LAYOUT_NAO_RECONHECIDO`) vira falha registrada, nunca nota. Para PDF que é só imagem existe um **OCR local opcional** (seção abaixo), desligado por padrão.

## Executar

Requisitos: Node 24 (versão testada), PostgreSQL (papel `nf_extractor`, bancos `nf_extractor` e `nf_extractor_test`).

```bash
cp .env.example .env            # preencha APP_KEY (node ace generate:key) e DB_PASSWORD
npm install
node ace migration:run
node ace user:create-admin admin@exemplo.com --name Administrador   # a chave aparece uma única vez
npm run dev
```

Testes: `node ace test` (unit, functional e browser/Playwright, sempre em PostgreSQL). Qualidade: `npm run lint` e `npm run typecheck`.
Cobertura sobre uma pasta de PDFs: `node ace nf:coverage <pasta>`; texto posicional de cada PDF: `node ace nf:dump <pasta>`.

## OCR local (opcional)

Para PDFs só de imagem (`SEM_TEXTO`), para os que têm camada de texto sem layout reconhecível e para **imagens enviadas diretamente** (JPG, PNG, WEBP e BMP). Tudo roda na máquina (nenhum PDF sai dela): `pdftoppm` renderiza a página a 300 dpi e o Tesseract (`tesseract.js`, WASM) lê o texto com posição, que passa pelos mesmos parsers.

```bash
sudo apt install poppler-utils                      # pdftoppm
mkdir -p tessdata && curl -L -o tessdata/por.traineddata \
  https://github.com/tesseract-ocr/tessdata_fast/raw/main/por.traineddata
# em .env:
OCR_ENABLED=true
```

- Os arquivos de notas extraídas ficam em `storage/uploads/<sha256>.<ext>` (ou `STORAGE_PATH`), fora do git e da pasta pública; notas enviadas antes desse recurso não têm arquivo e mostram "Arquivo original não disponível".
- Arquivo que não é extraído também é guardado, junto com o que foi lido (`extraction_failures.partial`); `/extraction-failures/:id` mostra os dados e o arquivo lado a lado. Reenviar o mesmo arquivo atualiza a falha; se a nota passar a ser lida, ela é criada e a falha some. Nota já extraída continua só como `DUPLICADO`.
- O OCR só entra quando a camada de texto não produz nenhum documento reconhecível; PDF com texto nunca passa por ele. Imagem não tem camada de texto, então só o OCR a lê; com `OCR_ENABLED=false` ela é recusada com o motivo `IMAGEM_SEM_OCR`.
- Imagens são levadas à largura de uma A4 a 300 dpi (`sharp`), em tons de cinza e com a orientação EXIF corrigida. **A qualidade da imagem manda**: PNG a 150 dpi leu 2 de 3 notas de teste e JPG a 100 dpi leu 0 de 3; prefira capturas e fotos nítidas, retas e com pelo menos o equivalente a 150 dpi.
- **Toda nota vinda de OCR sai com `confidence: ALERTA` e o aviso `EXTRAIDO_POR_OCR`**, porque OCR erra dígito. CNPJ, chave e soma das parcelas continuam sendo conferidos.
- Sem `pdftoppm` ou sem o modelo, o PDF segue como `SEM_TEXTO` (com aviso no log).
- Diagnóstico: `node ace nf:ocr-text <arquivo.pdf>` mostra o que o OCR leu, linha a linha.
- No corpus de 94 PDFs: 87 extraídos sem OCR e 90 com OCR (3 `ALERTA`). Continuam fora: 2 capturas de tela de compra e 1 cartão-presente (não são notas) e 1 NFS-e cujo total o OCR separa em duas linhas.

## Autenticação e perfis

Header `x-api-token: nfx_<12hex>_<64hex>` em todas as rotas `/api`. Sem token ou token inválido/revogado: `401`; perfil sem permissão: `403`.

| Perfil     | Permissões                                                        |
| ---------- | ----------------------------------------------------------------- |
| `ADMIN`    | tudo: usuários, upload, falhas, cobertura e consultas              |
| `CONSUMER` | somente leitura: notas, CSV e emitentes                            |

A chave é de **visualização única**: só aparece na resposta que a cria ou rotaciona (`Cache-Control: no-store`); no banco fica apenas o hash SHA-256. Rotacionar revoga a anterior. Um ADMIN não altera o próprio perfil nem a própria situação.

## Endpoints

Respostas de lista: `{ "data": [...], "metadata": { total, perPage, currentPage, lastPage } }`. Valores monetários são strings decimais exatas (`"152.50"`); datas em `YYYY-MM-DD`. Erros de validação: `422`.

### ADMIN

| Método e rota                         | Descrição                                                                 |
| ------------------------------------- | ------------------------------------------------------------------------- |
| `GET /api/users`, `GET /api/users/:id` | lista (paginada) e detalhe                                                |
| `POST /api/users`                     | cria usuário `{ email, fullName?, role }`; devolve a chave uma única vez       |
| `PATCH /api/users/:id`                | altera `fullName`, `role`, `active`                                            |
| `POST /api/users/:id/api-key`         | rotaciona a chave (a anterior é revogada)                                  |
| `POST /api/invoices`                  | upload de um PDF ou imagem, campo multipart `file`                         |
| `POST /api/invoices/batch`            | vários PDFs/imagens (sem limite de quantidade, 5 MB cada), campo `files`   |
| `GET /api/extraction-failures`        | arquivos não extraídos, com motivo                                         |
| `GET /api/coverage`                   | preenchimento por campo, por tipo, por confiança e falhas por motivo       |

Resultado do upload, por arquivo: `{ filename, notes: [{ status, invoiceId?, confidence?, warnings?, reason?, missing? }] }`.
`status`: `EXTRAIDO` (`201`), `NAO_EXTRAIDO` (`reason`: `NAO_PDF` (nem PDF nem imagem), `IMAGEM_SEM_OCR`, `SEM_TEXTO`, `LAYOUT_NAO_RECONHECIDO`, `CAMPOS_OBRIGATORIOS_AUSENTES`, `ARQUIVO_INVALIDO`) ou `DUPLICADO`. Um PDF com várias notas (uma chave de acesso cada) vira várias notas. Reenviar o mesmo arquivo, ou a mesma nota em outro arquivo, é idempotente (`DUPLICADO`): vale hash do arquivo, chave de acesso e (emitente, tipo, número, série).

### ADMIN e CONSUMER

| Método e rota                               | Descrição                                                    |
| ------------------------------------------- | ------------------------------------------------------------ |
| `GET /api/me`                               | usuário da chave                                             |
| `GET /api/invoices`                         | notas, com filtros, ordenação e paginação                    |
| `GET /api/invoices/:id`                     | nota com emitente e parcelas                                 |
| `GET /api/invoices/:id/file`                | arquivo original (PDF ou imagem) da nota, inline         |
| `GET /api/invoices/export`                  | CSV (UTF-8 com BOM, até 10 000 linhas) da mesma filtragem    |
| `GET /api/issuers`                          | emitentes (`q`, `page`, `perPage`) com contagem de notas     |
| `GET /api/issuers/:document/invoices`       | notas de um emitente, por CNPJ/CPF só com dígitos            |

Filtros de `/api/invoices`: `issuer` (nome ou CNPJ/CPF), `branch`, `number`, `docType` (`DANFE`/`NFCE`/`NFSE`), `confidence` (`OK`/`ALERTA`), `issueFrom`, `issueTo`, `minAmount`, `maxAmount`, `sort` (`issueDate`, `totalAmount`, `invoiceNumber`, `createdAt`), `direction`, `page`, `perPage` (máx. 100).

## Campos extraídos

| Campo                  | Origem                                                                       |
| ---------------------- | ---------------------------------------------------------------------------- |
| fornecedor / razão social | emitente                                                                  |
| CNPJ/CPF               | emitente (chave de acesso na DANFE); separa as notas por emitente           |
| filial                 | nome e CNPJ do destinatário (DANFE) ou tomador (NFS-e)                       |
| número, série          | chave de acesso (DANFE) ou rótulos do documento                             |
| data de emissão        | rótulo de emissão                                                            |
| data de competência    | só NFS-e; `null` nos demais tipos                                            |
| valor total, desconto  | rótulos "Valor total da nota" e "Desconto"                                   |
| acréscimo              | `null` na DANFE (não há campo; não se deriva de frete/seguro/outras despesas) |

`confidence` é `ALERTA` quando algo não confere (CNPJ/CPF com dígito inválido, CNPJ ou número divergente da chave, soma das parcelas diferente do total); os motivos ficam em `warnings`.

## Páginas

Login por e-mail + chave. `/invoices` (filtros, ordenação, CSV) e `/invoices/:id` para os dois perfis (cards à esquerda e, à direita, o arquivo original embutido na página, via `GET /invoices/:id/file`; setas ←/→ trocam de nota na mesma lista filtrada e ordenada, Esc volta à lista com os filtros e a página); `/upload`, `/extraction-failures`, `/coverage` e `/users` só para ADMIN.
