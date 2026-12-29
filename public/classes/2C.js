export default [
  {
    id: "2c-1",
    group: 1,
    title: "地爆天星",
    titleEn: "地爆天星",
    summary: "白色塔樓架喺平台上，沿住樓旁彎道可以望到後方嘅綠地。",
    summaryEn: "White towers rise above a raised deck. The bend in the road opens a view of the green space behind them.",
    alt: "地爆天星模型。白色塔樓架喺平台上，沿住樓旁彎道可以望到後方嘅綠地。",
    altEn: "地爆天星 model. White towers rise above a raised deck. The bend in the road opens a view of the green space behind them.",
    accent: "#397da6",
    photoCount: 2,
    buildings: [["平台塔樓", 22, 61, 30, 40, 37, "#f1ede2", "deck"], ["方樓", 54, 66, 15, 23, 13, "#f1ede2", "glass"], ["粉紅樓", 12, 16, 9, 13, 15, "#ecadc2", "glass"], ["小樓", 87, 18, 7, 12, 8, "#f1ede2", "glass"]],
    plots: [[22, 62, 33, 44, "#55acd3"], [12, 17, 12, 19, "#e98bad"]],
    plotUses: ["residential", "mall"],
    parks: [[[22, 6], [80, 6], [80, 30], [22, 30]], [[64, 31], [80, 31], [80, 48], [64, 48]]],
    roads: [[6, [[42, 32], [42, 90], [67, 90], [82, 55]]], [6, [[42, 32], [60, 32]]]],
    start: [42, 86, 0],
    crossings: [[52, 90, "x"]]
  },
  {
    id: "2c-2", group: 2, title: "地球的某一個街", titleEn: "A Street Somewhere on Earth",
    summary: "由藍樓出發，沿草地行到粉紅高樓，再望向對面兩座白樓之間嘅紫色連廊。",
    summaryEn: "Follow the grass from the blue block to the pink tower and look across at the purple walkway between the white buildings.",
    alt: "地球的某一個街，草地環繞藍樓、粉紅高樓及白色樓群。", altEn: "Grass borders blue, pink and white buildings.",
    accent: "#b65380", photoCount: 4,
    buildings: [["藍樓",25,59,20,14,12,"#1751a3","steps"],["白塔",47,27,11,17,26,"#faf7ee","slender"],["白色雙塔",70,27,17,21,24,"#faf7ee","deck"],["粉紅高樓",66,62,11,18,32,"#ecadc2","slender"]],
    plots:[[25,60,25,22,"#efcf43"],[55,27,32,25,"#aa78d1"],[70,61,31,24,"#2966a7"],[86,17,10,10,"#ea873b"]],
    plotUses:["school","commercial","residential","other"],
    parks:[[[14,14],[36,14],[36,40],[14,40]],[[14,73],[43,73],[38,84],[14,84]],[[38,80],[86,80],[86,84],[38,84]],[[85,25],[89,25],[89,82],[85,82]]],
    roads:[[5,[[39,15],[39,44],[82,44],[82,15]]],[5,[[39,44],[39,57],[52,57]]]],
    start:[50,69,0],crossings:[[53,44,"x"]],
    corridors:[[52.5,61.5,27]]
  },
  {
    id: "2c-3",
    group: 3,
    title: "2c group3",
    titleEn: "2c group3",
    summary: "斜向天橋跨過主街，連起藍色高樓同對面嘅雙塔。",
    summaryEn: "A diagonal footbridge spans the main road between a blue high-rise and the twin towers opposite.",
    alt: "2c group3模型。斜向天橋跨過主街，連起藍色高樓同對面嘅雙塔。",
    altEn: "2c group3 model. A diagonal footbridge spans the main road between a blue high-rise and the twin towers opposite.",
    accent: "#157ab6",
    photoCount: 2,
    buildings: [["連體塔", 39, 79, 14, 18, 25, "#157ab6", "gate"], ["西塔", 22, 29, 9, 18, 29, "#157ab6", "slender"], ["東塔", 79, 25, 14, 23, 32, "#157ab6", "steps"]],
    plots: [[10, 26, 12, 41, "#efcf43"], [29, 25, 25, 40, "#e98bad"], [24, 31, 15, 26, "#55acd3"], [61, 25, 14, 39, "#72aa55"], [78, 25, 19, 39, "#55acd3"], [17, 77, 26, 31, "#e98bad"], [39, 79, 17, 27, "#55acd3"], [66, 74, 16, 18, "#ea873b"]],
    plotUses: ["school", "mall", "residential", "green", "residential", "mall", "residential", "other"],
    parks: [[[47, 63], [53, 63], [53, 90], [47, 90]], [[76, 62], [85, 62], [85, 92], [76, 92]]],
    roads: [[6, [[4, 54], [87, 54]]], [6, [[44, 5], [44, 54]]], [6, [[56, 54], [56, 95]]]],
    start: [56, 90, 0],
    crossings: [[65, 54, "x"]],
    bridges: [[30, 54, -0.82, 15, [[-1,0],[1,0]]]]
  },
  {
    id: '2c-4', group: 4, title: '綠化區', titleEn: '綠化區', accent: '#27814b', photoCount: 5,
    summary: '西面草坪同深藍色大樓之間有條小路。行過十字形藍塔同紫色長廊，就到東南面嘅 L 形綠地。',
    summaryEn: 'A short street separates the western lawn from the dark blue block. Walk past the cross-shaped tower and purple canopy to reach the L-shaped green space in the southeast.',
    alt: '模型斜角相，紅色階梯樓、深藍雙塔同淺藍十字形高樓分列紫色長廊兩旁。',
    altEn: 'Oblique view of a stepped red block, twin blue towers and a turquoise cross-shaped tower around a purple canopy.',
    buildings: [
      ['深藍色長樓',11,73,16,13,28,'#1654a8','steps'],
      ['深藍雙塔',30,19,17,28,33,'#1152a6','twin'],
      ['淺藍十字塔',30,64,12,25,38,'#149dcc','cruciform'],
      ['紅色階梯樓',56,13,12,20,36,'#dc5148','steps'],
      ['紫色長廊',45,54,10,7,5,'#7750a2','arcade']
    ],
    plots: [
      [11,73,20,25,'#69c5d3'],[30,19,20,35,'#69c5d3'],[30,64,14,33,'#69c5d3'],
      [52,14,7,24,'#69c5d3'],[59,14,7,24,'#724297'],[45,54,10,12,'#ea8540'],
      [76,21,20,38,'#efd24a']
    ],
    plotUses: ['residential','residential','residential','residential','commercial','other','school'],
    parks: [
      [[2,8],[20,8],[20,48],[2,48]],
      [[54,34],[62,34],[62,45],[80,45],[80,98],[54,98]],
      [[87,4],[99,4],[87,39]]
    ],
    roads: [[5.6,[[1,54],[21,54]]],[5.2,[[63,30],[52,30],[52,43]]]],
    start: [5,54,1.57], crossings: [[13,54,"x"]]
  }
];
