// 言葉の途中で折れないように、折ってよい所を決める。Safari には日本語の文節で折る指定（word-break: auto-phrase）が無い
const BREAKS = /([をにがはとどでものへてたるうく、])(?=[一-龥ァ-ヶ\d]|かけら|はね玉|もらえる|たくさん|どんどん|どっと|さらに|もう|もっと|ふくらむ|たまる)/g;

export const phrasesOf = (text) => text.replace(/(\d) /g, '$1\u00a0').replace(BREAKS, '$1\n').split('\n');

// 折ってよい所に wbr を挟む。style.css の word-break: keep-all と組で使う
export function setPhrases(element, text) {
  element.replaceChildren(...phrasesOf(text).flatMap((part, i) => (i ? [document.createElement('wbr'), part] : [part])));
}
