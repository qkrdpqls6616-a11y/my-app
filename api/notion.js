export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { pageId, token } = req.body;
  if (!pageId || !token) return res.status(400).json({ error: 'pageId와 token이 필요해' });

  try {
    // 페이지 기본 정보
    const pageRes = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
      headers: { 'Authorization': `Bearer ${token}`, 'Notion-Version': '2022-06-28' }
    });
    const pageData = await pageRes.json();
    if (!pageRes.ok) return res.status(400).json({ error: pageData.message || '페이지를 불러올 수 없어' });

    // 페이지 제목 추출
    const titleProp = Object.values(pageData.properties || {}).find(p => p.type === 'title');
    const title = titleProp?.title?.map(t => t.plain_text).join('') || '제목 없음';

    // 블록(본문) 내용 가져오기
    const blocksRes = await fetch(`https://api.notion.com/v1/blocks/${pageId}/children?page_size=100`, {
      headers: { 'Authorization': `Bearer ${token}`, 'Notion-Version': '2022-06-28' }
    });
    const blocksData = await blocksRes.json();

    // 텍스트 추출
    function extractText(block) {
      const richTextTypes = ['paragraph','heading_1','heading_2','heading_3','bulleted_list_item','numbered_list_item','to_do','toggle','quote','callout'];
      for (const type of richTextTypes) {
        if (block[type]?.rich_text) {
          return block[type].rich_text.map(t => t.plain_text).join('');
        }
      }
      return '';
    }

    const text = (blocksData.results || [])
      .map(extractText)
      .filter(t => t.trim().length > 0)
      .join('\n');

    if (!text || text.length < 50) {
      return res.status(400).json({ error: '페이지에서 텍스트를 충분히 읽을 수 없어. 내용이 있는 페이지인지 확인해줘.' });
    }

    return res.status(200).json({ title, text, length: text.length });
  } catch (e) {
    return res.status(500).json({ error: '노션 연결 중 오류가 났어: ' + e.message });
  }
}
