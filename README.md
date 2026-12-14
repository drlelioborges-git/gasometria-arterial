# Gasometria arterial

Aplicativo estático para ler e interpretar gasometria arterial no próprio celular. A foto e os números ficam na aba do navegador.

Feito por Lélio Borges, CRM-MG 37920. A interface está em português do Brasil. Demonstração publicada à mão, sem ligar o Git: [gasometria-arterial-llsm.vercel.app](https://gasometria-arterial-llsm.vercel.app).

> **Aviso médico.** Ferramenta de uso educacional e de apoio à decisão para profissionais de saúde. Não substitui o julgamento clínico, o contexto do paciente nem a conferência do laudo original. Não é diagnóstico, não indica conduta e não é dispositivo médico regulamentado. As faixas de compensação são estimativas de estudos populacionais e pressupõem um distúrbio simples, quase em equilíbrio.

> **Privacidade.** O código não envia a foto nem os números a um servidor, não os grava e não tem campo de identificação. Não há analytics. O service worker guarda só os arquivos estáticos do aplicativo. Nada de paciente é armazenado ou transmitido. Mesmo assim, não fotografe nome, prontuário, pulseira, QR ou código de barras.

![Resultado do exemplo sintético: acidose mista](docs/resultado-exemplo.png)

## English

On-device arterial blood gas interpreter for health professionals. OCR and the acid-base math run in the browser. Photos and numbers are not uploaded, stored, or sent to a third party, and there is no analytics. This is educational decision support and does not replace clinical judgment or the original lab report. Setup, formulas, and deployment are documented in Portuguese above and below. Code copyright 2026 Lélio Borges, MIT License, with vendored Tesseract files under their own licenses.

## Como usar

1. Abra o site no Chrome.
2. Toque em **Fotografar laudo** ou **Escolher imagem da galeria**, ou digite os valores sem foto.
3. Confira cada número. O leitor erra vírgula, sinal de menos e a letra O. Corrija antes de interpretar.
4. Toque em **Interpretar**.

Ao fechar a aba ou tocar em **Nova análise**, a foto e o resultado somem.

O botão **Carregar exemplo sintético** usa um laudo falso, sem paciente, só para ver o fluxo.

Depois da primeira abertura, o Chrome oferece instalar o atalho. A partir daí o aplicativo e os arquivos de OCR ficam no telefone e a leitura funciona sem rede.

## O que a leitura faz

Com pH, PaCO2 e HCO3 ela aponta o distúrbio principal, a faixa de compensação e quando o par não fecha como distúrbio simples:

- Acidose metabólica: fórmula de Winter, PaCO2 = 1,5 × HCO3 + 8 ± 2.
- Alcalose metabólica: PaCO2 ≈ 40 + 0,7 × (HCO3 − 24) ± 2 (Berend, NEJM 2018), conferida também com a regra 0,6 da ATS. Vale a união das duas faixas.
- Acidose respiratória: HCO3 sobe cerca de 1 mEq/L (aguda, ±2) ou 4 mEq/L (crônica, ±3) a cada 10 mmHg de PaCO2. A resposta crônica está comentada no código como Berend 2018.
- Alcalose respiratória: HCO3 cai cerca de 2 mEq/L (aguda, ±2) ou 5 mEq/L (crônica, ±2) a cada 10 mmHg.

Se PaCO2 e HCO3 empurram o pH para o mesmo lado, a leitura chama distúrbio misto, não compensação.

Há também uma checagem grosseira de pH na direção respiratória (cerca de 0,008 por mmHg no quadro agudo e 0,003 no crônico). O código a mostra como conferência, não como classificador.

A equação de Henderson-Hasselbalch do código, com pK 6,1 e solubilidade 0,0301, avisa quando pH, PaCO2 e HCO3 não fecham entre si: pH = 6,1 + log10( HCO3 / (0,0301 × PaCO2) ).

A estimativa de excesso de base padrão no código (Van Slyke / Siggaard-Andersen) é SBE ≈ 0,93 × [(HCO3 − 24,4) + 14,8 × (pH − 7,40)]. Serve para confrontar o BE informado. Não há citação bibliográfica completa desse passo no repositório.

Com Na e Cl calcula o ânion gap sem potássio, `Na − (Cl + HCO3)`, referência habitual 8–12. Albumina, se informada em g/dL, corrige o gap em 2,5 mEq/L para cada 1 g/dL abaixo ou acima de 4 (Figge 1998). Com gap elevado, mostra a razão delta `(AG − 12) / (24 − HCO3)` e os cortes 0,4 / 0,8 / 2. O código chama o 12 subtraído e esses cortes de valor de ensino (o comentário cita LITFL para a linha de base 12).

FiO2, se informada, vira relação PaO2/FiO2. 21 pode ser digitado como 21 ou 0,21. As faixas seguem a definição de Berlin, com um corte extra de normal / reduzida acima de 300. Lactato ≥ 2 é elevado; ≥ 4 entra como alerta.

## Rodar neste computador

Exige Node.js 20 ou mais recente.

```bash
npm install
npm test
npm run dev
```

O teste inclui o OCR do arquivo `fixtures/teste-gaso.png`. `npm run build` gera a pasta `dist` e, antes disso, roda `tsc --noEmit`. `npm run preview` serve essa pasta.

Não há variável de ambiente. O campo `"private": true` no `package.json` só impede publicação acidental no npm. O código-fonte pode ser público.

## Publicar

O build é `npm run build` e a pasta publicada é `dist`.

O endereço no ar hoje foi enviado manualmente para a Vercel, sem conexão com este Git. Ligar o repositório à Vercel é um passo à parte e não faz parte deste código.

### Cloudflare Pages

1. Crie um projeto Pages apontando para este repositório.
2. Comando de build: `npm run build`.
3. Diretório de saída: `dist`.
4. Versão do Node: 22.

O arquivo `public/_headers` entra no `dist` e o Cloudflare aplica os cabeçalhos de segurança. Os arquivos em `/tessdata/` precisam ser entregues como estão, sem o servidor descompactar o `.gz` antes do navegador. O cabeçalho desta pasta pede `Content-Type: application/octet-stream` de propósito.

### Vercel

1. Importe o repositório.
2. Framework: Vite.
3. O `vercel.json` já define os mesmos cabeçalhos.

Nos dois casos o plano gratuito basta: o site é só arquivo estático.

## Contribuir

O caminho está em [CONTRIBUTING.md](CONTRIBUTING.md). Conduta em [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Relato de segurança em [SECURITY.md](SECURITY.md).

## Exemplo sintético

O laudo de teste não tem paciente. Os valores são pH 7,21, PaCO2 58, PaO2 82, HCO3 18, BE −6, SaO2 95, lactato 2,4, Na 140, K 4,2, Cl 104 e glicose 126.

A leitura esperada é **acidose mista (respiratória e metabólica)**: os dois desvios pioram o pH. O ânion gap é 18, a razão delta é 1 e o lactato 2,4 está elevado sem explicar o gap inteiro. O pH calculado pela Henderson-Hasselbalch com este HCO3 e esta PaCO2 fica em cerca de 7,11, então o aplicativo avisa que os três números não fecham entre si.

No teste automático e no Chrome, o OCR deste arquivo preenche os onze campos sem erro, inclusive o sinal do BE.

## Limitações

- Foto torta, sombra, manuscrito ou laudo em duas colunas faz o OCR errar. Por isso o formulário é editável. JPEG e PNG funcionam; HEIC pode falhar.
- Não distingue sangue arterial de venoso e não sabe se o quadro é agudo ou crônico. Mostra as duas faixas.
- As faixas são estimativas de população, não alvo do paciente. Perto da borda, a clínica decide.
- O ânion gap normal muda com o analisador. A conta usa 8–12, sem potássio.
- A correção pela albumina é aproximada.
- PaO2/FiO2 não fecha diagnóstico de SDRA. A definição de Berlin também exige suporte e quadro clínico.
- A PaO2 normal cai com a idade. Sem FiO2, o corte usado é 80 mmHg.
- Não calcula osmol gap, cetoácidos nem gasometria venosa.
- Não guarda histórico. Se a aba fechar, a análise se perde.
- Não é dispositivo médico regulamentado.

## Terceiros

O leitor de imagem é o [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0), com o núcleo `tesseract.js-core` (Apache-2.0). Os arquivos de português e inglês `@tesseract.js-data` 4.0.0 best int estão copiados em `public/tessdata`, e o worker e o núcleo em `public/tesseract`, para o site funcionar sem CDN. O worker copiado para o repositório aponta para `worker.min.js.LICENSE.txt` (MIT e BSD-3-Clause dos módulos que ele embute).

O restante deste repositório está sob a licença MIT. Veja [LICENSE](LICENSE).

A biblioteca traz, como padrão, endereços em `cdn.jsdelivr.net` para quando o caminho do worker, do núcleo ou do idioma não é informado. Este aplicativo informa os três caminhos no próprio site. No navegador, `connect-src 'self'` recusa outra origem.

## Referências das contas

As referências abaixo já estavam neste repositório. Não foram acrescentadas outras citações além dos nomes que os comentários do código já usam (Henderson-Hasselbalch, Van Slyke / Siggaard-Andersen, LITFL).

- Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. Ann Intern Med. 1967;66:312-322. Fórmula de Winter.
- Berend K. Diagnostic Use of Base Excess in Acid–Base Disorders. N Engl J Med. 2018;378:1419-1428. Compensação da alcalose metabólica e respostas aguda e crônica.
- American Thoracic Society. Interpretation of ABGs. Regra de 0,6 na alcalose metabólica e tabela de compensação.
- Figge J, Jabor A, Kazda A, Fencl V. Anion gap and hypoalbuminemia. Crit Care Med. 1998;26:1807-1810.
- ARDS Definition Task Force. JAMA. 2012;307:2526-2533. Faixas da relação P/F, com a ressalva acima.
