# Croqui de Eventos

App web para montar croquis padronizados de eventos e anexá-los às solicitações feitas aos órgãos municipais. Foi pensado para quem não tem prática com Canva ou com ferramentas de IA: você arrasta os elementos, posiciona no mapa e baixa as pranchas prontas.

Ele é feito só com HTML, CSS, JavaScript e JSON. Não tem servidor nem banco de dados, por isso pode ser hospedado de graça no GitHub Pages.

## O que o app faz

1. **Montar a planta.** Você arrasta elementos (gazebo, tenda, palco, mesas, cadeiras, banheiro químico, ambulância, food truck, banner, totem, grade, equipe, área do evento e outros) para uma grade em metros. Dá para girar, mudar o tamanho e mostrar as medidas. A legenda numerada se monta sozinha, por exemplo "02 – Três mesas de 1 m x 1 m".
2. **Posicionar no mapa.** Você busca o endereço ou cola as coordenadas (ou o link) do Google Maps e arrasta o croqui sobre a imagem de satélite. O desenho já aparece em escala real.
3. **Revisar e exportar.** O app gera 3 pranchas no formato 4:3, iguais às apresentações usadas hoje:
   - croqui com a legenda "Descrição de materiais";
   - local do evento, com o ponto marcado no satélite;
   - disposição dos materiais no local.

   Você escolhe um dos temas (Padrão, EVG Universal, FJU, Terapia do Amor, Força Teen Universal, Grupo Arimateia ou Universal) e baixa as pranchas em **PDF** ou **PNG**.

Com **Salvar projeto** você baixa um arquivo `.json`, que pode ser aberto depois com **Abrir projeto**, por você ou por um colega. O app também guarda o último croqui no próprio navegador.

## Publicar no GitHub Pages (sem usar linha de comando)

1. Entre no [GitHub](https://github.com) e clique em **New repository**.
2. Dê um nome, por exemplo `croqui-eventos`, e escolha **Public**. No plano gratuito, o GitHub Pages só funciona com repositório público.
3. Na página do repositório recém-criado, clique em **uploading an existing file**.
4. Descompacte o `.zip` no seu computador. Abra a pasta `croqui-eventos` e arraste **todo o conteúdo dela** (as pastas `assets`, `css`, `dados`, `js` e `vendor`, além de `index.html`, `README.md`, `.gitignore` e `.nojekyll`) para a área de upload. Arraste o conteúdo, não a pasta em si.
   - Os arquivos que começam com ponto (`.gitignore` e `.nojekyll`) costumam ficar ocultos. No Windows, ative em Explorador de Arquivos → Exibir → Itens ocultos. No Mac, use Cmd + Shift + ponto. Se não aparecerem, pode seguir sem eles, porque o app funciona do mesmo jeito.
5. Clique em **Commit changes**.
6. Vá em **Settings** → **Pages**. Em **Build and deployment**, escolha **Source: Deploy from a branch**, depois **Branch: main** e a pasta **/ (root)**, e clique em **Save**.
7. Espere 1 ou 2 minutos e recarregue a página. O endereço do app aparece no topo, algo como `https://SEU-USUARIO.github.io/croqui-eventos/`. É esse link que você manda para os colegas.

Para atualizar o app depois, envie de novo os arquivos alterados pelo mesmo botão **Add file → Upload files**. O site se atualiza sozinho em alguns minutos.

### Se preferir usar o Git

```bash
git init
git add .
git commit -m "Primeira versão do Croqui de Eventos"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/croqui-eventos.git
git push -u origin main
```

Depois, ative o Pages como no passo 6.

## Testar no computador

O app lê os arquivos da pasta `dados/`. Por segurança, o navegador bloqueia essa leitura quando você abre o `index.html` com dois cliques, e aparece um aviso. Para testar no computador, sirva a pasta com um servidor simples:

- **Com Python:** abra o terminal dentro da pasta e rode `python -m http.server 8000`. Depois, abra `http://localhost:8000`.
- **Com VS Code:** instale a extensão **Live Server**, clique com o botão direito em `index.html` e escolha **Open with Live Server**.

No GitHub Pages isso não é necessário.

## Estrutura das pastas

```
index.html              página do app
css/estilo.css          visual do app
js/app.js               editor da planta, mapa, temas e exportação
dados/catalogo.json     lista de elementos (nome, tamanho padrão, categoria)
dados/temas.json        temas das pranchas (cores e logo de cada grupo)
assets/logos/           logos dos grupos
assets/icone.svg        ícone da aba do navegador
vendor/leaflet/         biblioteca do mapa (Leaflet 1.9.4, licença BSD-2)
vendor/jspdf/           biblioteca do PDF (jsPDF 2.5.1, licença MIT)
.nojekyll               avisa o GitHub Pages para publicar os arquivos como estão
```

## Personalizar

### Mudar ou criar um tema

Edite `dados/temas.json`. Cada tema tem:

| Campo | Onde aparece |
|---|---|
| `id` | identificador interno, sem espaços (ex.: `meugrupo`) |
| `nome` | nome mostrado no seletor |
| `band` | fundo da faixa do título |
| `titulo` / `tituloEsc` | texto da faixa: primeira parte e parte depois do "–" |
| `destaque` | nome do local, em letras grandes, nas pranchas 2 e 3 |
| `badge` | círculos com os números |
| `texto` | legenda, medidas e coordenadas |
| `ponto` | marcador do local no mapa |
| `logo` | caminho da imagem, por exemplo `assets/logos/meugrupo.png`. Deixe sem esse campo se o tema não tiver logo. |

Para criar um tema, copie um bloco, mude os valores e coloque a imagem da logo em `assets/logos/`. PNG com fundo transparente fica melhor.

### Adicionar um elemento

Edite `dados/catalogo.json` e acrescente uma linha como esta:

```json
{"tipo": "camarim", "nome": "Camarim", "plural": "camarins", "genero": "m", "cat": "Estruturas", "w": 3, "h": 3}
```

- `w` e `h` são a largura e a profundidade padrão, em metros.
- `genero` (`m` ou `f`) serve para a legenda escrever "Dois camarins" ou "Duas tendas".
- Use `"forma": "circ"` para itens redondos.
- Use `"semMedida": true` para a legenda não mostrar as medidas.
- Use `"legenda": false` para o item não entrar na legenda.

Um elemento novo aparece como um retângulo genérico. Para ele ter um desenho próprio, acrescente uma entrada com o mesmo `tipo` no objeto `ICONES` em `js/app.js`. Os desenhos são SVG numa caixa de 100 × 100.

## Mapas e serviços usados

- **Imagens de satélite e nomes de ruas:** Esri World Imagery e camadas de referência da Esri. Não precisam de chave, e o crédito aparece no mapa e nas pranchas.
- **Busca de endereços:** Nominatim, do OpenStreetMap. Serve para buscas feitas por pessoas, uma de cada vez. Não use para buscas automáticas em massa.
- **Google Maps:** não foi usado, porque exige uma chave de API com cartão de crédito cadastrado. Você pode copiar as coordenadas ou o link do Google Maps e colar no app.

Esses serviços são gratuitos e não têm garantia de funcionamento. Para uso institucional em grande volume, vale verificar os termos de uso da Esri e do OpenStreetMap.

## Privacidade

Os croquis ficam apenas no navegador de quem usa o app e nos arquivos `.json` salvos. Nada é enviado para um servidor do projeto, porque ele não tem servidor. A busca de endereços envia o texto digitado ao Nominatim, e o mapa baixa as imagens da Esri.
