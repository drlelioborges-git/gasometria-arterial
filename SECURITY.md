# Segurança

Gasometria é um site estático. A interpretação e o OCR rodam no navegador. Não há servidor de aplicação, banco, conta de usuário nem arquivo de ambiente.

## O que relatar

- Forma de a foto, os números digitados ou o texto do OCR saírem do aparelho.
- Cabeçalho de segurança (`Content-Security-Policy`, em especial `connect-src`) que deixe de restringir a origem do próprio site.
- Dependência ou arquivo versionado com credencial, token ou dado pessoal.
- Outro problema que afete quem usa o aplicativo com laudo na mão.

Consulta sobre uma fórmula, faixa ou texto clínico é sugestão de issue, não relatório de segurança.

## Como relatar

Escreva ao mantenedor por um canal privado. Não abra issue pública com detalhe de exploração, segredo, foto de laudo ou dado de paciente.

Quando o repositório estiver numa forja com aviso privado de segurança (por exemplo, GitHub Security Advisories), use esse caminho. Até lá, a mensagem privada ao mantenedor é o canal. Este arquivo não lista e-mail porque o projeto não publica um.

Inclua na mensagem o efeito, a versão ou o commit, e um caso com números inventados. Não inclua laudo real.

## O que este aplicativo guarda

No código atual, a foto fica numa URL local da aba (`blob:`) e os números ficam no estado da página. Fechar a aba ou tocar em **Nova análise** descarta os dois. Não há `localStorage`, `sessionStorage` nem envio a serviço de analytics. O service worker só guarda os arquivos estáticos do próprio aplicativo para abrir sem rede.

Os caminhos do Tesseract no aplicativo apontam para arquivos servidos pelo próprio site. A política `connect-src 'self'` recusa outra origem.
