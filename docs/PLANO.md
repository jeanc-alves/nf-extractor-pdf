# Plano — API de extração de dados de NF (PDF)

Projeto (AdonisJS 7 + Inertia/React + PostgreSQL). Corpus de exemplo em `notas/` (94 PDFs).

## Achados do corpus
- Metadados do PDF não carregam dado fiscal: a extração parte da **camada de texto** do conteúdo.
- 89 PDFs têm texto; 5 são imagem (sem OCR → `NAO_EXTRAIDO` / `SEM_TEXTO`).
- Tipos: DANFE (NF-e) ~81, NFC-e, NFS-e (3, únicas com "Competência").
- Nome com vários números = **uma** nota com parcelas (bloco "Faturas"); o nome do arquivo não é dado.

## Decisões fechadas
- Fornecedor e razão social = emitente; filial = CNPJ do destinatário; separação por CNPJ/CPF do emitente.
- Só PostgreSQL (testes também). AdonisJS + Inertia (UI de validação).
- Competência `null` fora da NFS-e. Sem OCR, sem IA, sem fallback para exceções.
- Parcelas em `invoice_installments`. Uma nota por chave de acesso (separa por página se houver mais de uma).
- Incluídas: indicador de confiança, cobertura do corpus, exportação CSV. **Fora:** download do PDF original.

## Modelo de dados
`users` (role ADMIN|CONSUMER, active) · `api_keys` (prefix, key_hash SHA-256, last_used_at, revoked_at) ·
`issuers` (document só dígitos, único) · `invoices` (access_key único, issuer_id, branch, number, series,
issue_date, competence_date, total_amount, discount, surcharge, doc_type, confidence, source_filename,
file_sha256 único, uploaded_by) · `invoice_installments` · `extraction_failures` (reason, file_sha256).
Valores em `numeric(14,2)`.

## Auth
- API: header `x-api-token`; SHA-256 + comparação em tempo constante; token `nfx_<prefix>_<segredo>` com
  `crypto.randomBytes`; **exibido uma única vez** (criação e rotação); rotação revoga a anterior.
- UI: sessão por cookie (`secure`, `httpOnly`), login por e-mail + chave; sem cadastro público.
- Primeiro ADMIN por comando ace; chave exibida uma vez no terminal.

## Rotas
| | ADMIN | CONSUMER |
|---|---|---|
| `POST /api/invoices`, `/api/invoices/batch` | ✔ | 403 |
| `GET /api/invoices`, `/:id`, `/api/issuers`, `/api/issuers/:document/invoices`, CSV | ✔ | ✔ |
| `GET /api/extraction-failures`, `/api/coverage` | ✔ | 403 |
| `/api/users` CRUD, perfil, `POST /api/users/:id/api-key` | ✔ | 403 |

Páginas Inertia: `/login`, `/users` (ADMIN), `/invoices` (tabela paginada + filtros na URL), `/invoices/:id`,
`/upload` (ADMIN), `/extraction-failures` (ADMIN), `/coverage` (ADMIN).

## Critérios de aceite
- CA1 sem/ inválido/ revogado/ inativo → 401. CA2 CONSUMER em rota de escrita → 403.
- CA3 ADMIN cria/edita/desativa/troca perfil. CA4 token em claro uma única vez; banco guarda só hash.
- CA5 rotação invalida a anterior. CA6 não remover/desativar o último ADMIN nem o próprio perfil.
- CA7 upload 1..N PDFs com resultado individual (`EXTRAIDO`/`NAO_EXTRAIDO`/`DUPLICADO`); falha não derruba o lote.
- CA8 corpus: fornecedor, CPF/CNPJ, número, emissão e total em ≥ 85% dos PDFs com texto (recalibrar após 1ª medição).
- CA9 desconto/acréscimo `0.00` se rótulo com zero, `null` se sem rótulo. CA10 competência só se declarada.
- CA11 nunca inventar valor; obrigatório ausente → `NAO_EXTRAIDO`, nada em `invoices`.
- CA12 sem texto / layout desconhecido / não-PDF → motivo, sem fallback.
- CA13 idempotência por chave de acesso (e `file_sha256`). CA14 limite de tamanho e de arquivos por lote; magic bytes `%PDF`.
- CA15 persistência vinculada ao emitente. CA16 listagem por CNPJ/CPF com filtros e paginação. CA17 `numeric` e ISO-8601.
- CA18 testes unitários por parser + caracterização no corpus + e2e (auth, perfil, upload); type-check e suíte verdes.
- CA19 diff revisado à mão contra `sonar-clean-code.md`.
- CA20 UI com o mesmo controle de perfil. CA21 chave exibida uma vez; nunca em props Inertia nem resposta posterior.
- CA22 indicador de confiança: CNPJ com DV válido, CNPJ/número batendo com a chave, soma das parcelas = total.
- CA23 cobertura por campo (qtd e %) sobre o corpus. CA24 CSV exporta a tabela filtrada.

## Fases
1. Esqueleto: Adonis + Postgres, migrations, perfis, middlewares de chave e de perfil, remover signup, seed do ADMIN.
2. Usuários e chaves (API + `/users`).
3. Extração: `PdfTextExtractor`, detector, parsers DANFE/NFC-e/NFS-e, validações, relatório de cobertura.
4. Upload e persistência, idempotência, falhas.
5. Consultas, filtros, CSV, páginas Inertia.
6. e2e, revisão Sonar manual, README.

## Andamento
- [x] Scaffold `nf-extractor` (kit react/Inertia), troca SQLite → PostgreSQL, migration base, type-check ok.
- [x] Fase 1: `users` (role, active, sem senha), `api_keys` (hash SHA-256, revogação), `ApiKeyService`,
  middlewares `apiToken` e `role`, login da UI por e-mail + chave, `/signup` removido, CSRF isento só em `/api/`,
  comando `node ace user:create-admin <email> [--rotate]`, `GET /api/me`. 13 testes, type-check e lint verdes.
- [x] Fase 2: `/api/users` (ADMIN) e página `/users` (Inertia): criar, perfil, ativar/desativar, nova chave.
  Chave em claro só na resposta de criação/rotação (API: `Cache-Control: no-store`; UI: flash + diálogo, some ao
  fechar ou recarregar). ADMIN não rebaixa nem desativa a si mesmo (basta para nunca ficar sem ADMIN ativo:
  quem altera é sempre um ADMIN ativo). 26 testes, type-check e lint verdes; fluxo conferido no navegador.
- [x] Fase 3 (extração): `PdfTextExtractor` (pdfjs, posição de cada trecho), detector de tipo, parsers DANFE/NFC-e/NFS-e
  por grade de colunas, validações de confiança, orquestrador `InvoiceExtractor`, comandos `nf:coverage` e `nf:dump`.
  **Corpus (94 PDFs): 87 extraídos, 0 alertas.** Falhas: 5 só imagem (`SEM_TEXTO`) e 2 NFS-e sem rótulos
  (`LAYOUT_NAO_RECONHECIDO`, exceções fora do escopo). Das 89 com texto: 97,8%. Total = valor no nome do arquivo em 66 de 69
  comparáveis (as 3 diferenças são do nome do arquivo, não do PDF). 51 testes, type-check e lint verdes.
  - Pendente de decisão: definição de **acréscimo** na DANFE (hoje = frete + seguro + outras despesas acessórias).
- [x] Fase 4 (upload e persistência): tabelas `issuers`, `invoices` (dinheiro em `numeric`, índice único por emitente+tipo+número+série
  e por chave de acesso), `invoice_installments`, `extraction_failures` (única por hash+motivo). `POST /api/invoices` (1 PDF, campo `file`),
  `POST /api/invoices/batch` (sem limite de quantidade, campo `files`, 5 MB cada) e `GET /api/extraction-failures`, todos ADMIN. Idempotência por hash do arquivo,
  chave de acesso e emitente+número+série (`DUPLICADO`). Tipo do arquivo conferido pelo conteúdo (`ARQUIVO_INVALIDO`) e por `%PDF-` (`NAO_PDF`).
  Acréscimo da DANFE = `null` (decisão do usuário). **E2E com o extrator real: 86 notas, 62 emitentes, 14 parcelas, 0 alertas, 7 falhas;
  reenvio de tudo = 100% `DUPLICADO`.** 57 testes, type-check e lint verdes.
- [x] Fase 5: consultas (`GET /api/invoices`, `/:id`, `/api/issuers`, `/api/issuers/:document/invoices`, CSV, `/api/coverage`) e páginas
  Inertia (`/invoices`, `/invoices/:id`, `/upload`, `/extraction-failures`, `/coverage`). Filtros GET tratam campo vazio como não informado.
  `/dashboard` redireciona para `/invoices`. CONSUMER lê notas e CSV; upload, falhas, cobertura e usuários são ADMIN. 71 testes, type-check e
  lint verdes. Corpus reenviado no banco de dev: 86 notas, 0 alertas, 7 falhas. **Ressalva: as telas React não foram abertas no navegador**
  (login por Playwright não executado); resolvido na fase 6 (e2e no navegador).
- [x] Fase 6: e2e no navegador (Japa + Playwright, `tests/browser`): ADMIN envia PDF e vê nota na lista e no detalhe; CONSUMER não vê
  Upload/Usuários e recebe 403 em `/upload`; chave errada fica no login. Revisão Sonar manual do diff: corrigidos S2077 (SQL com template em
  `coverage_service`, agora query builder), S1125 e S2871; sem ternário aninhado, `var`, `Math.random`, `key` por índice nem `new` de service.
  README com setup e especificação da API. 74 testes, type-check e lint verdes.
- [x] Extra (pedido do usuário): OCR local opcional (Tesseract via `tesseract.js` + `pdftoppm`), `OCR_ENABLED`, só quando a camada de texto
  não gera documento reconhecível; nota por OCR sempre `ALERTA` + `EXTRAIDO_POR_OCR`. Corpus: 87 -> 90 notas (sem OCR continua 87, sem
  regressão). Corrigido junto: CNPJ do emitente sem chave nunca pode ser o do destinatário. Limite de arquivos por envio removido.
- [x] Extra (pedido do usuário): upload de imagem (JPG, PNG, WEBP, BMP) pelo mesmo OCR local; formato decidido pelo conteúdo; imagem normalizada a 300 dpi (`sharp`); `IMAGEM_SEM_OCR` quando o OCR está desligado. Limite real: qualidade da imagem (PNG 150 dpi 2/3 notas; JPG 100 dpi 0/3).
