# LW TECH Boardview

Bancada de diagnóstico eletrônico no navegador, baseada no visualizador BoardLoupe. A página inicial e o catálogo estão em português. Os painéis, atalhos e mensagens nativas do visualizador seguem a interface do BoardLoupe em inglês.

- **Visualizador** — abre arquivos locais ou uma demonstração GenCAD da placa Glasgow revC3. O motor oferece busca de componentes, pinos e redes, destaque de conexões, camadas, frente e verso, medição e exportação conforme o formato.
- **Catálogo** — 635 referências públicas do ZXW, com filtros por marca, pesquisa de variante e links de fonte. Pode haver várias referências para um aparelho. As entradas indicam metadados e não incluem os diagramas proprietários. A demonstração é um arquivo independente e redistribuível.
- **Processamento** — arquivos escolhidos pelo técnico são processados no navegador. A aplicação é estática e não usa banco de clientes, ordens de serviço ou credenciais da LW TECH.
- **Créditos** — [BoardLoupe](https://github.com/Hands-On-Security/BoardLoupe), com revisão fixada em `b8240c94d3507868d48398882c46fd6514d3324b`. A demonstração pertence ao acervo de testes do BoardLoupe e segue a licença 0BSD. As licenças vão junto da versão compilada.

## Compilar e executar

Requisitos: Bash, Python 3, Node.js 24, npm, curl, patch e tar. Execute na pasta deste projeto:

```bash
bash scripts/build.sh
python3 -m http.server 8080 --directory dist
```

Abra `http://localhost:8080`. O script usa um checkout descartável em `.upstream/`. Para usar uma cópia já extraída da mesma revisão, informe seu caminho absoluto em `BOARDLOUPE_CHECKOUT`. Publique somente `dist/` em um host de conteúdo estático. Os caminhos são relativos para permitir publicação sob um subdiretório.

Clique ou toque em um componente para centralizar e aproximar. Toque novamente no corpo do mesmo componente para aprofundar o zoom. Use **Enquadrar placa** para voltar à vista inteira. A demonstração abre com trilhas de cobre visíveis.

O número de camadas, a geometria do cobre e os dados disponíveis dependem do arquivo de origem. Para uso de bancada, confirme o código e a revisão da placa física. A função de abrir arquivos protegidos exige uma chave fornecida pelo próprio usuário quando o formato a requer.
