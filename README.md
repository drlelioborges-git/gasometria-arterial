# Gasometria

Aplicativo estático para ler e interpretar gasometria arterial no próprio celular. A foto e os números não saem do aparelho: não há servidor, banco, analytics nem campo de identificação do paciente.

Feito para uso no telefone (Chrome no Android). A interface está em português do Brasil.

![Resultado do exemplo sintético: acidose mista](docs/resultado-exemplo.png)

## Como usar

1. Abra o site no Chrome.
2. Toque em **Fotografar laudo** ou **Escolher imagem da galeria**, ou digite os valores sem foto.
3. Confira cada número. O leitor erra vírgula, sinal de menos e a letra O. Corrija antes de interpretar.
4. Toque em **Interpretar**.

Não fotografe nome, prontuário, pulseira, QR ou código de barras. Recorte a imagem se eles aparecerem. Nada é gravado: ao fechar a aba ou tocar em **Nova análise**, a foto e o resultado somem.

O botão **Carregar exemplo sintético** usa um laudo falso, sem paciente, só para ver o fluxo.

Depois da primeira abertura, o Chrome oferece instalar o atalho. A partir daí o aplicativo e os arquivos de OCR ficam no telefone e a leitura funciona sem rede.

## O que a leitura faz

Com pH, PaCO2 e HCO3 ela aponta o distúrbio principal, a faixa de compensação e quando o par não fecha como distúrbio simples:

- Acidose metabólica: fórmula de Winter, PaCO2 = 1,5 × HCO3 + 8 ± 2.
- Alcalose metabólica: PaCO2 ≈ 40 + 0,7 × (HCO3 − 24) ± 2 (Berend, NEJM 2018), conferida também com a regra 0,6 da ATS. Vale a união das duas faixas.
- Acidose respiratória: HCO3 sobe cerca de 1 mEq/L (aguda, ±2) ou 4 mEq/L (crônica, ±3) a cada 10 mmHg de PaCO2.
- Alcalose respiratória: HCO3 cai cerca de 2 mEq/L (aguda, ±2) ou 5 mEq/L (crônica, ±2) a cada 10 mmHg.

Se PaCO2 e HCO3 empurram o pH para o mesmo lado, a leitura chama distúrbio misto, não compensação.

Com Na e Cl calcula o ânion gap sem potássio, `Na − (Cl + HCO3)`, referência habitual 8–12. Albumina, se informada em g/dL, corrige o gap em 2,5 mEq/L para cada 1 g/dL abaixo ou acima de 4 (Figge 1998). Com gap elevado, mostra a razão delta `(AG − 12) / (24 − HCO3)` e os cortes 0,4 / 0,8 / 2.

FiO2, se informada, vira relação PaO2/FiO2. 21 pode ser digitado como 21 ou 0,21. Lactato ≥ 2 é elevado; ≥ 4 entra como alerta. A equação de Henderson-Hasselbalch avisa quando pH, PaCO2 e HCO3 não fecham entre si.

Isto é apoio à decisão. Não é diagnóstico, não prescreve conduta e não substitui o laudo nem o julgamento clínico.

## Rodar neste computador

Exige Node 20 ou mais recente.

```bash
npm install
npm test
npm run dev
```

O teste inclui o OCR do arquivo `fixtures/teste-gaso.png`. `npm run build` gera a pasta `dist`. `npm run preview` serve essa pasta.

## Publicar de graça

Não é preciso variável de ambiente. O build é `npm run build` e a pasta publicada é `dist`.

### Cloudflare Pages

1. Crie um projeto Pages apontando para este repositório.
2. Comando de build: `npm run build`.
3. Diretório de saída: `dist`.
4. Versão do Node: 22.

O arquivo `public/_headers` entra no `dist` e o Cloudflare aplica os cabeçalhos de segurança. Os arquivos em `/tessdata/` precisam ser entregues como estão, sem o servidor descompactar o `.gz` antes do navegador. O cabeçalho desta pasta pede `Content-Type: application/octet-stream` de propósito.

### Vercel Hobby

1. Importe o repositório.
2. Framework: Vite.
3. O `vercel.json` já define os mesmos cabeçalhos.

Nos dois casos o plano gratuito basta: o site é só arquivo estático.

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

O leitor de imagem é o [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0), com os arquivos de português e inglês `@tesseract.js-data` 4.0.0 best int, copiados para `public/tessdata` e `public/tesseract` para o site funcionar sem CDN.

## Referências das contas

- Albert MS, Dell RB, Winters RW. Quantitative displacement of acid-base equilibrium in metabolic acidosis. Ann Intern Med. 1967;66:312-322. Fórmula de Winter.
- Berend K. Diagnostic Use of Base Excess in Acid–Base Disorders. N Engl J Med. 2018;378:1419-1428. Compensação da alcalose metabólica e respostas aguda e crônica.
- American Thoracic Society. Interpretation of ABGs. Regra de 0,6 na alcalose metabólica e tabela de compensação.
- Figge J, Jabor A, Kazda A, Fencl V. Anion gap and hypoalbuminemia. Crit Care Med. 1998;26:1807-1810.
- ARDS Definition Task Force. JAMA. 2012;307:2526-2533. Faixas da relação P/F, com a ressalva acima.
