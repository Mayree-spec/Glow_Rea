import JSZip from 'jszip';

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function slugifyFileName(title = 'story') {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'glow-rea-story'
  );
}

function paragraphsToXhtml(content = '') {
  const blocks = String(content)
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return '<p></p>';
  }

  return blocks
    .map((block) => `<p>${escapeXml(block).replace(/\n/g, '<br />')}</p>`)
    .join('\n');
}

async function tryFetchCover(coverUrl) {
  if (!coverUrl) return null;
  try {
    const res = await fetch(coverUrl);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    const buffer = await res.arrayBuffer();
    const isPng = contentType.includes('png');
    return {
      buffer,
      mediaType: isPng ? 'image/png' : 'image/jpeg',
      ext: isPng ? 'png' : 'jpg'
    };
  } catch {
    return null;
  }
}

export async function downloadStoryAsEpub(story, chapters = [], authorName = 'Author') {
  const zip = new JSZip();

  // EPUB spec requires uncompressed 'mimetype' first
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.folder('META-INF').file(
    'container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`
  );

  const oebps = zip.folder('OEBPS');
  const coverData = await tryFetchCover(story.coverUrl);

  oebps.file(
    'style.css',
    `body {
  font-family: Georgia, serif;
  line-height: 1.65;
  margin: 0 5%;
}
h1.chapter-title {
  font-size: 1.5em;
  margin-bottom: 1em;
  text-align: center;
}
p {
  text-indent: 1.2em;
  margin: 0 0 0.75em 0;
}
.meta {
  text-align: center;
  font-style: italic;
  margin-bottom: 2em;
}`
  );

  const orderedChapters = [...chapters].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const manifestItems = [
    '<item id="style" href="style.css" media-type="text/css" />',
    '<item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav" />'
  ];
  const spineRefs = [];
  const navLinks = [];

  if (coverData) {
    const coverFile = `cover.${coverData.ext}`;
    oebps.file(coverFile, coverData.buffer);
    manifestItems.push(
      `<item id="cover-image" href="${coverFile}" media-type="${coverData.mediaType}" properties="cover-image" />`
    );
  }

  // Title / Synopsis page
  oebps.file(
    'title.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <title>${escapeXml(story.title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <h1 class="chapter-title">${escapeXml(story.title)}</h1>
  <p class="meta">By ${escapeXml(story.author?.name || authorName)}</p>
  ${story.description ? `<p>${escapeXml(story.description)}</p>` : ''}
</body>
</html>`
  );
  manifestItems.push('<item id="title-page" href="title.xhtml" media-type="application/xhtml+xml" />');
  spineRefs.push('<itemref idref="title-page" />');
  navLinks.push(`<li><a href="title.xhtml">${escapeXml(story.title)}</a></li>`);

  orderedChapters.forEach((chap, idx) => {
    const chapNum = idx + 1;
    const chapTitle = chap.title || `Chapter ${chapNum}`;
    const fileName = `chapter-${chapNum}.xhtml`;
    const itemId = `chap-${chapNum}`;

    oebps.file(
      fileName,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <title>${escapeXml(chapTitle)}</title>
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <h1 class="chapter-title">Chapter ${chapNum}: ${escapeXml(chapTitle)}</h1>
  ${paragraphsToXhtml(chap.content)}
</body>
</html>`
    );

    manifestItems.push(`<item id="${itemId}" href="${fileName}" media-type="application/xhtml+xml" />`);
    spineRefs.push(`<itemref idref="${itemId}" />`);
    navLinks.push(`<li><a href="${fileName}">Chapter ${chapNum}: ${escapeXml(chapTitle)}</a></li>`);
  });

  oebps.file(
    'toc.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <title>Table of Contents</title>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol>
      ${navLinks.join('\n      ')}
    </ol>
  </nav>
</body>
</html>`
  );

  const bookId = `urn:uuid:${story.id || Date.now()}`;
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');

  oebps.file(
    'content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escapeXml(bookId)}</dc:identifier>
    <dc:title>${escapeXml(story.title)}</dc:title>
    <dc:creator>${escapeXml(story.author?.name || authorName)}</dc:creator>
    <dc:language>en</dc:language>
    ${story.genre ? `<dc:subject>${escapeXml(story.genre)}</dc:subject>` : ''}
    ${story.description ? `<dc:description>${escapeXml(story.description)}</dc:description>` : ''}
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    ${spineRefs.join('\n    ')}
  </spine>
</package>`
  );

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugifyFileName(story.title)}.epub`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatChapterForWattpad(chapter, chapterNumber = 1, storyTitle = '') {
  const heading = `Chapter ${chapterNumber}: ${chapter?.title || `Chapter ${chapterNumber}`}`;
  const cleanBody = String(chapter?.content || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const headerPrefix = storyTitle ? `${storyTitle}\n${heading}\n\n` : `${heading}\n\n`;
  return `${headerPrefix}${cleanBody}\n\n---\nRead more chapters on Glow Rea`;
}

export function formatStoryBlurbForWattpad(story, authorName = 'Author') {
  return `${story.title}\nBy ${story.author?.name || authorName}${
    story.genre ? ` • ${story.genre}` : ''
  }\n\n${story.description || ''}\n\nPublished on Elixir`.trim();
}