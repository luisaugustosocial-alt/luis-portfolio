import React, { useEffect, useState } from 'react';
import { LANGS, T } from './i18n.js';
import { readContentCache, writeContentCache } from './App.jsx';

const CONTACT = '+55 77 99867-4715 · @luis.artsz';

const DOCS = {
  privacidade: {
    pt: { title: 'Política de Privacidade', back: '← Voltar ao portfólio', updated: 'Última atualização: 24 de dezembro de 2026', sections: [
      ['1. Controlador dos dados', 'Este site é o portfólio profissional de Luís Augusto dos Santos Rodrigues, designer, videomaker e publicitário, sediado em Bom Jesus da Lapa (BA). Para qualquer assunto sobre privacidade e proteção de dados, o canal de contato é ' + CONTACT + '. Esta política segue a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 — LGPD) e o Marco Civil da Internet (Lei nº 12.965/2014).'],
      ['2. Quais dados são coletados', 'a) Dados que você fornece: nome, número de WhatsApp (opcional), serviços selecionados e observações no formulário de estimativa; nome e comentário, se você comentar em uma publicação do feed de um projeto. b) Dados técnicos mínimos gerados pelo acesso, como endereço IP, tipo de navegador e registros de acesso mantidos pelos provedores de hospedagem, nos termos do art. 15 do Marco Civil da Internet. c) Preferências guardadas no seu próprio navegador (idioma, tema claro/escuro e moeda de conversão). Não coletamos dados sensíveis, não há cadastro de usuários, não há venda online e não pedimos senhas, documentos ou dados bancários neste site.'],
      ['3. Finalidade e base legal', 'Os dados do formulário servem exclusivamente para elaborar a estimativa e responder ao pedido de orçamento, com base no seu consentimento e nos procedimentos preliminares de contrato (art. 7º, I e V, da LGPD). Comentários são publicados para interação com o portfólio, com base no seu consentimento. Registros técnicos servem à segurança e ao funcionamento do site (legítimo interesse e obrigação legal). Não usamos seus dados para publicidade direcionada, não fazemos perfilamento e não vendemos nem alugamos dados pessoais.'],
      ['4. Compartilhamento e operadores', 'A mensagem de estimativa é enviada por você, pelo seu próprio WhatsApp (Meta Platforms), sujeita às políticas da Meta. Para o site funcionar, utilizamos operadores que podem tratar dados técnicos em nosso nome: Vercel (hospedagem), Google Firebase (banco de dados do conteúdo e comentários), ImageKit e Vercel Blob (armazenamento de imagens e vídeos) e o VLibras, do Governo Federal (acessibilidade em Libras). Cada operador trata os dados conforme suas próprias políticas e a legislação aplicável. Dados pessoais só serão fornecidos a autoridades mediante ordem legal ou judicial.'],
      ['5. Retenção e eliminação', 'Dados de orçamento são mantidos apenas pelo tempo necessário ao atendimento e à eventual relação comercial, e depois eliminados ou anonimizados. Comentários permanecem publicados até você pedir a remoção ou até a moderação removê-los. Registros de acesso são guardados pelo prazo legal de 6 meses (art. 15 do Marco Civil da Internet).'],
      ['6. Seus direitos (art. 18 da LGPD)', 'Você pode, a qualquer momento e gratuitamente, pelo contato acima: confirmar a existência de tratamento; acessar seus dados; corrigir dados incompletos ou desatualizados; pedir anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade; pedir a portabilidade; obter informação sobre compartilhamento; e revogar o consentimento. Responderemos em prazo razoável. Você também pode peticionar à Autoridade Nacional de Proteção de Dados (ANPD).'],
      ['7. Segurança', 'Adotamos medidas técnicas e administrativas razoáveis para proteger os dados contra acessos não autorizados, perda ou alteração, incluindo conexão criptografada (HTTPS), controle de acesso administrativo e regras de segurança no banco de dados. Nenhum sistema é absolutamente invulnerável; em caso de incidente relevante, comunicaremos os afetados e a ANPD nos termos da LGPD.'],
      ['8. Crianças e adolescentes', 'Este site é voltado a clientes e empresas e não é direcionado a menores de 18 anos. Não coletamos intencionalmente dados de crianças; se um responsável identificar dado de menor enviado sem consentimento, pode pedir a eliminação imediata pelo contato acima (art. 14 da LGPD).'],
      ['9. Cookies e armazenamento local', 'Não usamos cookies de rastreamento ou publicidade. O armazenamento local do navegador guarda somente preferências de uso (idioma, tema e moeda) e pode ser apagado por você a qualquer momento nas configurações do navegador, sem prejuízo da navegação.'],
      ['10. Alterações desta política', 'Esta política pode ser atualizada para refletir mudanças legais ou do site. A versão vigente é sempre a publicada nesta página, com a data de atualização no topo. Mudanças relevantes serão destacadas nesta página.'],
    ] },
    en: { title: 'Privacy Policy', back: '← Back to portfolio', updated: 'Last updated: December 2026', sections: [
      ['Who we are', 'This is the personal portfolio of Luís Augusto, designer, videomaker and advertiser. Contact: ' + CONTACT + '.'],
      ['What we collect', 'Only what you send yourself in the estimate form: your name, your WhatsApp (optional), the selected services and your notes. There is no online sale or sign-up on this site.'],
      ['How we use it', 'To build your estimate and reply to your quote request on WhatsApp. Nothing else.'],
      ['Sharing', 'We do not sell or rent your data. The form message is sent by you, through your own WhatsApp, using the WhatsApp service (Meta), which has its own privacy rules.'],
      ['Your rights (LGPD)', 'Under Brazil’s General Data Protection Law (Law No. 13,709/2018), you may at any time request access, correction or deletion of your data, and withdraw consent. Just contact us above.'],
      ['Cookies and local storage', 'The site stores in your browser only your preferences, such as the chosen language and conversion currency. We do not use this to track you.'],
      ['Changes', 'If this policy changes, the new version will be published on this same page.'],
    ] },
    es: { title: 'Política de Privacidad', back: '← Volver al portafolio', updated: 'Última actualización: diciembre de 2026', sections: [
      ['Quiénes somos', 'Este es el portafolio personal de Luís Augusto, diseñador, videomaker y publicitario. Contacto: ' + CONTACT + '.'],
      ['Qué recopilamos', 'Solo lo que tú mismo envías en el formulario de estimación: tu nombre, tu WhatsApp (opcional), los servicios seleccionados y tus observaciones. No hay venta en línea ni registro en este sitio.'],
      ['Para qué lo usamos', 'Para preparar tu estimación y responder a tu solicitud de presupuesto por WhatsApp. Nada más.'],
      ['Compartir datos', 'No vendemos ni alquilamos tus datos. El mensaje del formulario lo envías tú, desde tu propio WhatsApp, usando el servicio de WhatsApp (Meta), que tiene sus propias reglas de privacidad.'],
      ['Tus derechos (LGPD)', 'Según la Ley General de Protección de Datos de Brasil (Ley n.º 13.709/2018), puedes pedir en cualquier momento acceso, corrección o eliminación de tus datos, y revocar el consentimiento. Solo contáctanos arriba.'],
      ['Cookies y almacenamiento local', 'El sitio guarda en tu navegador solo tus preferencias, como el idioma elegido y la moneda de conversión. No usamos esto para rastrearte.'],
      ['Cambios', 'Si esta política cambia, la nueva versión se publicará en esta misma página.'],
    ] },
    fr: { title: 'Politique de Confidentialité', back: '← Retour au portfolio', updated: 'Dernière mise à jour : décembre 2026', sections: [
      ['Qui sommes-nous', 'Ceci est le portfolio personnel de Luís Augusto, designer, vidéaste et publicitaire. Contact : ' + CONTACT + '.'],
      ['Ce que nous collectons', 'Uniquement ce que vous envoyez vous-même dans le formulaire d’estimation : votre nom, votre WhatsApp (facultatif), les services sélectionnés et vos remarques. Il n’y a ni vente en ligne ni inscription sur ce site.'],
      ['À quoi cela sert', 'À préparer votre estimation et à répondre à votre demande de devis sur WhatsApp. Rien d’autre.'],
      ['Partage', 'Nous ne vendons ni ne louons vos données. Le message du formulaire est envoyé par vous, depuis votre propre WhatsApp, via le service WhatsApp (Meta), qui a ses propres règles de confidentialité.'],
      ['Vos droits (LGPD)', 'Selon la loi brésilienne sur la protection des données (loi n° 13.709/2018), vous pouvez à tout moment demander l’accès, la correction ou la suppression de vos données, et retirer votre consentement. Contactez-nous ci-dessus.'],
      ['Cookies et stockage local', 'Le site enregistre dans votre navigateur uniquement vos préférences, comme la langue choisie et la devise de conversion. Nous ne nous en servons pas pour vous suivre.'],
      ['Modifications', 'Si cette politique change, la nouvelle version sera publiée sur cette même page.'],
    ] },
    zh: { title: '隐私政策', back: '← 返回作品集', updated: '最后更新：2026年12月', sections: [
      ['我们是谁', '这是 Luís Augusto（设计师、视频制作人和广告人）的个人作品集。联系方式：' + CONTACT + '。'],
      ['我们收集什么', '仅收集您在估价表单中亲自发送的内容：您的姓名、WhatsApp（可选）、所选服务和备注。本站没有在线销售，也没有注册。'],
      ['用途', '用于生成您的估价，并通过 WhatsApp 回复您的报价请求。仅此而已。'],
      ['数据共享', '我们不会出售或出租您的数据。表单消息由您通过自己的 WhatsApp 发送，使用 WhatsApp（Meta）服务，该服务有其自己的隐私规则。'],
      ['您的权利（LGPD）', '根据巴西《通用数据保护法》（第 13.709/2018 号法律），您可以随时要求访问、更正或删除您的数据，并撤回同意。请通过上方联系方式联系我们。'],
      ['Cookie 与本地存储', '本站仅在您的浏览器中保存您的偏好，例如所选语言和换算货币。我们不会用它来追踪您。'],
      ['变更', '如果本政策发生变化，新版本将发布在本页面。'],
    ] },
    sw: { title: 'Sera ya Faragha', back: '← Rudi kwenye jalada', updated: 'Imesasishwa mwisho: Desemba 2026', sections: [
      ['Sisi ni nani', 'Hili ni jalada la kibinafsi la Luís Augusto, mbunifu, mtengenezaji wa video na mtaalamu wa matangazo. Mawasiliano: ' + CONTACT + '.'],
      ['Tunachokusanya', 'Ni kile tu unachotuma mwenyewe kwenye fomu ya makadirio: jina lako, WhatsApp yako (si lazima), huduma ulizochagua na maelezo yako. Hakuna uuzaji mtandaoni wala usajili kwenye tovuti hii.'],
      ['Tunakitumia kwa nini', 'Kuandaa makadirio yako na kujibu ombi lako la bei kupitia WhatsApp. Hakuna kingine.'],
      ['Kushiriki', 'Hatuuzi wala kukodisha data yako. Ujumbe wa fomu unatumwa na wewe, kupitia WhatsApp yako mwenyewe, kwa kutumia huduma ya WhatsApp (Meta), ambayo ina sheria zake za faragha.'],
      ['Haki zako (LGPD)', 'Kwa mujibu wa Sheria ya Ulinzi wa Data ya Brazil (Sheria Na. 13.709/2018), unaweza wakati wowote kuomba kufikia, kurekebisha au kufuta data yako, na kuondoa ridhaa. Wasiliana nasi hapo juu.'],
      ['Vidakuzi na hifadhi ya ndani', 'Tovuti huhifadhi kwenye kivinjari chako mapendeleo yako tu, kama lugha uliyochagua na sarafu ya ubadilishaji. Hatutumii hii kukufuatilia.'],
      ['Mabadiliko', 'Sera hii ikibadilika, toleo jipya litachapishwa kwenye ukurasa huu huu.'],
    ] },
  },
  termos: {
    pt: { title: 'Termos de Uso', back: '← Voltar ao portfólio', updated: 'Última atualização: 24 de dezembro de 2026', sections: [
      ['1. Objeto e aceitação', 'Estes Termos regulam o uso do site-portfólio de Luís Augusto dos Santos Rodrigues, designer, videomaker e publicitário, de Bom Jesus da Lapa (BA). Ao acessar e navegar neste site, você declara que leu e concorda com estes Termos e com a Política de Privacidade. Se não concordar, não utilize o site. Contato: ' + CONTACT + '.'],
      ['2. Natureza do site', 'Este é um portfólio profissional de apresentação de trabalhos e serviços (social media, design gráfico, criação de sites, landing pages e edição de vídeo). Não é loja virtual: não há venda de produtos, checkout ou recebimento de pagamentos dentro do site.'],
      ['3. Estimativas e orçamentos', 'Os valores exibidos (combos e seção de estimativa) são pré-orçamentos meramente indicativos, sempre “a partir de”, e não constituem proposta vinculante nem contrato, nos termos do Código Civil e do Código de Defesa do Consumidor (Lei nº 8.078/1990). O preço final, prazos, escopo e condições só se firmam após análise do projeto e acordo expresso entre as partes, por escrito ou mensagem confirmada. Promoções têm validade e condições próprias indicadas no material promocional.'],
      ['4. Propriedade intelectual', 'Textos, artes, fotografias, vídeos, marcas, logotipos e a identidade visual exibidos pertencem a Luís Augusto ou aos respectivos clientes e titulares, protegidos pela Lei de Direitos Autorais (Lei nº 9.610/1998) e pela Lei de Propriedade Industrial (Lei nº 9.279/1996). É proibido copiar, reproduzir, distribuir, modificar ou usar comercialmente qualquer conteúdo sem autorização prévia e expressa. O compartilhamento do link público do site é livre.'],
      ['5. Comentários e conteúdo do usuário', 'Ao comentar nas publicações, você é responsável pelo que escreve e garante que não viola direitos de terceiros nem a legislação. É proibido conteúdo ofensivo, discriminatório, difamatório, ilícito, spam ou que exponha dados pessoais de terceiros. Comentários podem ser moderados ou removidos sem aviso prévio, e o autor pode pedir a remoção do próprio comentário pelo contato acima.'],
      ['6. Uso permitido e proibido', 'Você se compromete a usar o site de forma lícita, sem tentar invadir áreas restritas, extrair dados em massa (scraping), sobrecarregar a infraestrutura, inserir código malicioso ou praticar qualquer ato que prejudique o site, seu titular ou terceiros, sob pena das sanções civis e penais cabíveis, incluídas as da Lei nº 12.737/2012 e do Marco Civil da Internet.'],
      ['7. Links e serviços de terceiros', 'O site contém links e integrações de terceiros (WhatsApp, Instagram, VLibras, entre outros). Não nos responsabilizamos pelo conteúdo, disponibilidade ou políticas desses serviços, que devem ser consultadas diretamente com seus provedores.'],
      ['8. Disponibilidade e responsabilidade', 'Empenhamo-nos em manter o site disponível e as informações corretas, mas não garantimos funcionamento ininterrupto nem ausência de erros. Na máxima extensão permitida pela lei, não respondemos por danos indiretos decorrentes do uso ou da indisponibilidade do site, sem prejuízo dos direitos do consumidor previstos em lei.'],
      ['9. Privacidade', 'O tratamento de dados pessoais segue a Política de Privacidade deste site, elaborada conforme a LGPD (Lei nº 13.709/2018).'],
      ['10. Alterações, lei aplicável e foro', 'Estes Termos podem ser atualizados a qualquer tempo; a versão vigente é a publicada nesta página. Aplica-se a legislação brasileira. Fica eleito o foro da comarca de Bom Jesus da Lapa (BA) para dirimir controvérsias, ressalvado o direito do consumidor de demandar em seu domicílio, conforme o Código de Defesa do Consumidor.'],
    ] },
    en: { title: 'Terms of Use', back: '← Back to portfolio', updated: 'Last updated: December 2026', sections: [
      ['About this site', 'This is the personal portfolio of Luís Augusto, designer, videomaker and advertiser. By browsing here, you agree to these terms. Contact: ' + CONTACT + '.'],
      ['An estimate is not a contract', 'The values in the estimate section are a pre-quote, always “starting from”. They do not close a contract or guarantee a final price: the final amount is agreed in conversation, according to your project’s scope.'],
      ['No online sales', 'This site does not sell products or receive payments. The form only builds a message for you to send on WhatsApp.'],
      ['Content ownership', 'Texts, images, projects and the visual identity of this portfolio belong to Luís Augusto or to the respective clients. Copying, reproducing or using this content without permission is prohibited.'],
      ['Proper use', 'Do not use this site for unlawful purposes, spam, or attempts to harm its operation.'],
      ['Changes', 'These terms may be updated; the version in force is always the one published on this page.'],
    ] },
    es: { title: 'Términos de Uso', back: '← Volver al portafolio', updated: 'Última actualización: diciembre de 2026', sections: [
      ['Sobre este sitio', 'Este es el portafolio personal de Luís Augusto, diseñador, videomaker y publicitario. Al navegar por aquí, aceptas estos términos. Contacto: ' + CONTACT + '.'],
      ['La estimación no es un contrato', 'Los valores de la sección de estimación son un presupuesto previo, siempre “desde”. No cierran un contrato ni garantizan el precio final: el valor definitivo se acuerda en la conversación, según el alcance de tu proyecto.'],
      ['Sin venta en línea', 'Este sitio no vende productos ni recibe pagos. El formulario solo arma un mensaje para que lo envíes por WhatsApp.'],
      ['Propiedad del contenido', 'Los textos, imágenes, proyectos y la identidad visual de este portafolio pertenecen a Luís Augusto o a los respectivos clientes. Está prohibido copiar, reproducir o usar ese contenido sin autorización.'],
      ['Uso adecuado', 'No uses este sitio para fines ilícitos, spam o intentos de perjudicar su funcionamiento.'],
      ['Cambios', 'Estos términos pueden actualizarse; la versión vigente es siempre la publicada en esta página.'],
    ] },
    fr: { title: 'Conditions d’Utilisation', back: '← Retour au portfolio', updated: 'Dernière mise à jour : décembre 2026', sections: [
      ['À propos de ce site', 'Ceci est le portfolio personnel de Luís Augusto, designer, vidéaste et publicitaire. En naviguant ici, vous acceptez ces conditions. Contact : ' + CONTACT + '.'],
      ['Une estimation n’est pas un contrat', 'Les valeurs de la section estimation sont un pré-devis, toujours « à partir de ». Elles ne concluent pas de contrat et ne garantissent pas le prix final : le montant définitif est convenu dans la conversation, selon le périmètre de votre projet.'],
      ['Pas de vente en ligne', 'Ce site ne vend pas de produits et ne reçoit pas de paiements. Le formulaire compose seulement un message à envoyer sur WhatsApp.'],
      ['Propriété du contenu', 'Les textes, images, projets et l’identité visuelle de ce portfolio appartiennent à Luís Augusto ou aux clients respectifs. Il est interdit de copier, reproduire ou utiliser ce contenu sans autorisation.'],
      ['Usage approprié', 'N’utilisez pas ce site à des fins illicites, pour du spam ou pour nuire à son fonctionnement.'],
      ['Modifications', 'Ces conditions peuvent être mises à jour ; la version en vigueur est toujours celle publiée sur cette page.'],
    ] },
    zh: { title: '使用条款', back: '← 返回作品集', updated: '最后更新：2026年12月', sections: [
      ['关于本站', '这是 Luís Augusto（设计师、视频制作人和广告人）的个人作品集。浏览本站即表示您同意这些条款。联系方式：' + CONTACT + '。'],
      ['估价不是合同', '估价部分的价格是预估报价，均为“起价”。它们不构成合同，也不保证最终价格：最终金额将在沟通中根据您的项目范围商定。'],
      ['无在线销售', '本站不销售产品，也不接收付款。表单只是生成一条供您通过 WhatsApp 发送的消息。'],
      ['内容所有权', '本作品集的文字、图片、项目和视觉识别归 Luís Augusto 或相应客户所有。未经许可，禁止复制、转载或使用这些内容。'],
      ['合理使用', '请勿将本站用于非法目的、垃圾信息或损害其运行的行为。'],
      ['变更', '这些条款可能会更新；现行版本始终为本页面发布的版本。'],
    ] },
    sw: { title: 'Masharti ya Matumizi', back: '← Rudi kwenye jalada', updated: 'Imesasishwa mwisho: Desemba 2026', sections: [
      ['Kuhusu tovuti hii', 'Hili ni jalada la kibinafsi la Luís Augusto, mbunifu, mtengenezaji wa video na mtaalamu wa matangazo. Kwa kuvinjari hapa, unakubali masharti haya. Mawasiliano: ' + CONTACT + '.'],
      ['Makadirio si mkataba', 'Thamani katika sehemu ya makadirio ni makadirio ya awali, daima “kuanzia”. Hayafungi mkataba wala kuhakikisha bei ya mwisho: kiasi cha mwisho hukubaliwa kwenye mazungumzo, kulingana na wigo wa mradi wako.'],
      ['Hakuna uuzaji mtandaoni', 'Tovuti hii haiuzi bidhaa wala kupokea malipo. Fomu huandaa tu ujumbe wa kutuma kupitia WhatsApp.'],
      ['Umiliki wa maudhui', 'Maandishi, picha, miradi na utambulisho wa kuona wa jalada hili ni mali ya Luís Augusto au wateja husika. Ni marufuku kunakili, kuzalisha tena au kutumia maudhui haya bila ruhusa.'],
      ['Matumizi sahihi', 'Usitumie tovuti hii kwa madhumuni haramu, barua taka, au majaribio ya kuharibu utendaji wake.'],
      ['Mabadiliko', 'Masharti haya yanaweza kusasishwa; toleo linalotumika daima ni lile lililochapishwa kwenye ukurasa huu.'],
    ] },
  },
};

// Textos legais editáveis no /admin: cada título/seção vira um campo em
// português; ao salvar, o admin traduz automaticamente pros outros idiomas.
const LEGAL_PREFIX = { privacidade: 'legalPrivacy', termos: 'legalTerms' };
const LEGAL_NAME = { privacidade: 'Privacidade', termos: 'Termos' };
export function legalTextFields() {
  const fields = [];
  for (const doc of ['privacidade', 'termos']) {
    const pre = LEGAL_PREFIX[doc]; const name = LEGAL_NAME[doc];
    fields.push([`${pre}Title`, `${name} — título`], [`${pre}Back`, `${name} — voltar`], [`${pre}Updated`, `${name} — última atualização`]);
    DOCS[doc].pt.sections.forEach((_, i) => {
      fields.push([`${pre}S${i + 1}Title`, `${name} — seção ${i + 1} título`]);
      fields.push([`${pre}S${i + 1}Body`, `${name} — seção ${i + 1} texto`]);
    });
  }
  return fields;
}
export function legalDefaultsByLang() {
  const out = {};
  for (const lang of Object.keys(DOCS.privacidade)) {
    out[lang] = {};
    for (const doc of ['privacidade', 'termos']) {
      const pre = LEGAL_PREFIX[doc]; const d = DOCS[doc][lang] || DOCS[doc].pt;
      out[lang][`${pre}Title`] = d.title;
      out[lang][`${pre}Back`] = d.back;
      out[lang][`${pre}Updated`] = d.updated;
      DOCS[doc].pt.sections.forEach((_, i) => {
        out[lang][`${pre}S${i + 1}Title`] = d.sections[i]?.[0] || '';
        out[lang][`${pre}S${i + 1}Body`] = d.sections[i]?.[1] || '';
      });
    }
  }
  return out;
}

export default function Legal({ doc }) {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('luis-portfolio-lang');
    return DOCS[doc][saved] ? saved : 'pt';
  });
  useEffect(() => {
    localStorage.setItem('luis-portfolio-lang', lang);
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  }, [lang]);
  // Textos salvos no admin (cache + Firestore) por cima do padrão embutido.
  const [saved, setSaved] = useState(() => readContentCache()?.texts || null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ db, firebaseReady }, { doc: fsDoc, getDoc }] = await Promise.all([
          import('./firebase.js'), import('firebase/firestore'),
        ]);
        if (!firebaseReady || !db || cancelled) return;
        const snap = await getDoc(fsDoc(db, 'settings', 'texts'));
        if (!cancelled && snap.exists()) { setSaved(snap.data()); writeContentCache({ texts: snap.data() }); }
      } catch { /* mantém o padrão/cache */ }
    })();
    return () => { cancelled = true; };
  }, []);
  const base = DOCS[doc][lang] || DOCS[doc].pt;
  const pre = LEGAL_PREFIX[doc];
  const mine = saved?.[lang] || {};
  const get = (key, fallback) => (typeof mine[key] === 'string' && mine[key].trim() ? mine[key] : fallback);
  const contact = get('contactLine', (T[lang] || T.pt).contactLine);
  const sections = DOCS[doc].pt.sections.map((_, i) => [
    get(`${pre}S${i + 1}Title`, base.sections[i]?.[0] || ''),
    get(`${pre}S${i + 1}Body`, base.sections[i]?.[1] || '').split(CONTACT).join(contact),
  ]).filter(([h, body]) => h.trim() || body.trim());
  const d = {
    title: get(`${pre}Title`, base.title),
    back: get(`${pre}Back`, base.back),
    updated: get(`${pre}Updated`, base.updated),
    sections,
  };
  return (
    <main className="legal">
      <div className="legal-top">
        <a className="legal-back" href="/">{d.back}</a>
        <div className="legal-langs">
          {LANGS.map((l) => (
            <button key={l.code} type="button" className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)}>{l.label}</button>
          ))}
        </div>
      </div>
      <h1 className="legal-title">{d.title}</h1>
      <p className="legal-updated">{d.updated}</p>
      {d.sections.map(([h, body]) => (
        <section key={h} className="legal-section">
          <h2>{h}</h2>
          <p>{body}</p>
        </section>
      ))}
      <footer className="legal-footer">© {new Date().getFullYear()} {get('footerRights', (T[lang] || T.pt).footerRights)}</footer>
    </main>
  );
}
