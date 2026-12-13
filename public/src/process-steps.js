export const processSteps = [
  ['手繪草稿', 'Sketch the neighbourhood',
    '參考元朗實地考察，繪畫不同建築用途、道路同位置嘅構思。',
    'Use site-visit findings to sketch building uses, streets and locations.'],
  ['電子版街區布局', 'Plan the layout online',
    '用老師製作嘅「元朗街區」3D 社區網站，將草圖整理成電子版布局。',
    'Use the teacher-built Yuen Long 3D community website to turn the sketch into a digital site plan.'],
  ['Tinkercad 建築設計', 'Design buildings in Tinkercad',
    '用 Tinkercad 將建築外形同體量做成立體設計。',
    'Use Tinkercad to model the shape and massing of individual buildings.'],
  ['實體社區地圖模型', 'Build the physical model',
    '將建築同道路、色塊及綠化組合成實體社區地圖模型。',
    'Assemble the buildings, roads, coloured plots and greenery into a physical neighbourhood model.'],
];

export const layoutExample = new URL('../images/district-design-example.png', import.meta.url).href;

export const buildingExample = new URL('../images/tinkercad-building.png', import.meta.url).href;

export const sketchExample = new URL('../making/13.webp', import.meta.url).href;
export const finishedExample = new URL('../photos/2d-1-model.webp', import.meta.url).href;

export const processFigures = [
  [sketchExample, 1050, 788,
    '2D 第 1 組的鉛筆草稿，從上方標出建築位置和土地用途。',
    'Class 2D Group 1’s pencil plan showing building locations and land uses from above.',
    '2D 第 1 組手繪草稿', 'Hand-drawn plan by Class 2D Group 1'],
  [layoutExample, 1908, 967,
    '元朗街區設計工具嘅畫面，顯示道路、地塊同建築位置。',
    'Yuen Long’s site-planning tool showing roads, plots and building locations.',
    '「元朗街區」電子版規劃介面', 'The Yuen Long digital site-planning interface'],
  [buildingExample, 1912, 925,
    'Tinkercad 工作平面上嘅高樓模型同尺寸標記。',
    'A tower and its dimensions on the Tinkercad workplane.',
    '用 Tinkercad 設計建築物', 'Building design in Tinkercad'],
  [finishedExample, 1280, 919,
    '2D 第 1 組完成的實體模型，塔樓、道路和綠地組合在同一張地圖上。',
    'Class 2D Group 1’s finished physical model, with towers, roads and greenery assembled on the map.',
    '2D 第 1 組完成品', 'Finished model by Class 2D Group 1'],
];
