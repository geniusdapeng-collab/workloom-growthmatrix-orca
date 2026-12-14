'use strict';
const { cameraOperationConflict, visibleReflection } = require('./shot-intent');

// A transfer rule is deliberately narrower than a genre or a director. It
// must match a sourced technique AND evidence on the current shot. The only
// generated prose is the operation, never a card's example scene or props.
const photograph = [
  ['withdrawal', /退潮速度/, /笑容|笑意|笑声/, '等笑容刚收起就把注意力停在眼神上，让周围的热闹继续留在原来的位置。', 27],
  ['obstruction', /帷幕揭示|揭示的克制/, /遮挡|前景|转角/, '把已有的遮挡保留在视线前方，关键轮廓逐步显出，边缘仍留一小块看不全的空间。', 24],
  ['vanishing-point', /公路的延伸/, /公路|道路|路径|轨道|街道|走廊|引导线/, '用原有路径延伸的方向串起近处边界与远处尽头，停在两者都能读清的位置。', 23],
  ['keepsake', /信物特写/, /信物|手表|纸条|纪念品|旧照/, '只让这件物品的关键轮廓在原构图里清晰一次，留到前后动作的交界再放开。', 27],
  ['scale', /渺小对巨大|比例锚点|质量的证明/, /大小对[照比]|尺度|巨大|渺小|庞大/, '保留最小的可辨参照，让它与最大轮廓始终同框，变化中也读得出二者的真实比例。', 21],
  ['arrival', /失败的擦肩/, /擦肩|迟一步|错过|来不及/, '同框保留目标与追赶者，一直等到两者距离再次拉大才结束，让错过发生在画面里。', 27],
  ['framing', /门的利用|门框与黑暗|景框即牢笼|舷窗的静观/, /门框|窗框|窗外|舷窗|玻璃窗|框中框/, '让原有边框成为画内的第二重边界，将主要变化留在框内空间，边框只压住一侧。', 23],
  ['horizon', /地平线|海平线的凝视/, /地平线|天际线|水天|远岸|海平线/, '以远方的分界线校准倾斜，让视线越过近处轮廓，在远端连续的明暗交界上停住。', 20],
  ['convoy', /巡航的流动|车队的沉默/, /车队|车流|车窗|行驶/, '让行进方向与沿途景物的反向位移形成对照，近处一掠而过，远处轮廓稍后移开。', 24],
  ['attention', /眼部微动|端详路径/, /眼神|眼部|面部|正脸/, '让视线在同一取景范围内微移，先留住原来的注视点，落定后等表情跟上。', 23],
  ['season', /季相的诚实/, /春日|初夏|盛夏|秋天|冬日|春天|夏日|雨季|秋收|四季/, '先读出当季最清晰的色块，再让冷暖变化只来自现场已有的明暗差，保留物体本色。', 17],
  ['order', /军团的几何|队列的缓慢|队列的同行|钢铁阅兵|线列推进/, /成排|队列|方阵|队伍|列队/, '沿原队列的走向交代间距，近端先读出单个轮廓，远端再合成连续的几何线。', 24],
  ['round-table', /圆桌的严肃/, /圆桌|圆形桌/, '先交代圆桌的对称边界，桌边局部变化时，保留另一侧的稳定轮廓作对照。', 23],
  ['distance', /试探的来回保留|害羞的躲闪/, /靠近.{0,9}退|试探|忽近忽远/, '让靠近、退开与再次接近的间距都能看见，最小的一次退让也保留完整。', 28],
  ['contrast', /时间物证|空舱回声|离场：跟走/, /离场|走远|空房|空舱|退去|消散|淡去/, '在主体退去后守住它刚才占据的位置，让剩下的细小变化把空处显出来。', 22],

  ['reaction', /余波的停留/, /拥抱|相拥|拥入怀|抱紧/, '拥抱动作刚刚结束时先留住两人之间最后一处接触，再看这处接触怎样松开。', 28],
  ['wind', /风的韵律/, /风|气流|\bwind\b/i, '沿既定风向把起伏错开，先动的一层回落时下一层才接住，风过后留住最后一点余动。', 34],
  ['wind', /风的可视化|风的痕迹|风的仪式/, /风|气流|\bwind\b/i, '让受风边缘先偏移，以相邻的稳定轮廓作参照，风力减弱时保留回摆的时间差。', 23],
  ['impact', /环境反应：|撞击的剪辑节拍|撞击的真实节拍/, /落[地水]|坠|撞|冲击|滴落|撞击|反弹|回弹|\b(?:impact|splash|drop)\b/i, '接触前稳住受力处，接触一刻让形变读得清，随后保留局部的余动。', 35],
  ['reflection', /倒影双世|镜面反射|低机位倒影|镜像与反射/, /倒影|映像|镜面|镜中|反射|倒映|映出|映着|\b(?:reflection|mirrored|reflected)\b/i, '沿已有映像的边缘保留明暗交界，让映像中的细节与原有位置相互对应。', 22],
  ['ripple', /涟漪预告|环境反应先学|震颤构图/, /波纹|水纹|涟漪|\bripples?\b/i, '先辨清纹路的起点，沿扩散方向逐层放宽间距，到边缘只留微弱的明暗起伏。', 30],
  ['light', /光影的时间表演|光的变化|光斑的陪伴|光的降临/, /透光|穿透|透亮|扫亮|光(?:斑|束|线|柱|影)?[^，。；]{0,8}(?:掠过|扫过|移动|透|增强|渐强|渐亮|斜穿|穿过|穿入)|背光|逆光|\bbacklit\b/i, '沿原光向依次读出边缘亮线、受光纹理和背光暗部，最高亮处仍能辨出细节。', 30],
  ['veil', /雾中显形|环境元素|雾与尘|层理作为画面主结构/, /薄雾|浓雾|云雾|雾气|烟尘|\b(?:fog|mist|haze)\b/i, '让近层的边缘保持清晰，远层轮廓随遮蔽程度逐级显隐，层与层之间留出灰阶。', 28],
  ['focus', /介质双焦|焦点的犹疑|焦点隔离|双主体轮流失焦|双重平面|焦点的疑神疑鬼/, /移焦|转焦|焦点.{0,12}(?:转向|转移|落到|移至|从)|拉焦|\brack focus\b/i, '在原焦点稍作停留，随动作一次把清晰面交给第二焦点，落焦后稳住边缘。', 30],
  ['texture', /证物仪式|锚点特写|数据的特写|手艺的特写|质感的诚实/, /材质|纹路|刻度|纹理|工艺|微距|细节|\b(?:texture|detail|macro)\b/i, '让最能识别主体的一处细节先被读清，高光止于轮廓之内，暗面保留细纹。', 19],
  ['symmetry', /对称与垂直|对称居中|对称的推近|中央构图/, /对称|中轴|居中|\bsymmetr/i, '以原有中轴校准画面两侧的间距，让细小的偏移在稳定的对称关系里显出来。', 16],
  ['negative-space', /三分法留白|平面化与留白|负空间|全景留白|还给天地/, /留白|负空间|空旷|空处|空余|\bnegative space\b/i, '把空处留在原构图的空侧，主体变化收束后让视线在这片留白里多停一拍。', 15],
  ['depth', /三层纵深|层理作为画面主结构|前景剪影|深焦|纵深/, /远景|纵深|远处|前景|近处|中景|\b(?:depth|foreground|horizon)\b/i, '近层只作框边参照，中层承担主要变化，远层保留完整轮廓，三层的明暗逐级拉开。', 13],
  ['rain', /雨的颗粒感|雨刷摆幅|雨的流逝|雨幕穿行|雨的浪漫/, /雨滴|雨丝|下雨|雨水|细雨|\brain\b/i, '以近处雨线的划过显出方向，远处雨幕只压低反差，主体轮廓始终可辨。', 26],
  ['contact', /跟手不跟脸|技术的深情|交接动作|触碰特写|手部插入|信物交接|手与爪的构图/, /手部|双手|手指|指尖|递给|握住|接过|\b(?:fingers?|hands?)\b/i, '让指尖和接触点同处画内，保留动作即将完成时的微小迟疑，再读清受力变化。', 24],
  ['obstruction', /转角延迟揭示|遮挡原则|前景遮挡|绕柱遮挡|障碍穿行/, /遮[蔽挡]|越过|掠过|转角|穿过|\bocclu/i, '先让前景边沿遮住局部，沿原路线逐步露出关键轮廓，揭示前后保持同一视线方向。', 18],
  ['repetition', /重复动作|队列作为几何|群体作为活体纹理/, /重复|成排|成群|一列|队伍|群体|阵列|一片片|\b(?:flock|crowd)\b/i, '先读出整体排列的方向，再让局部节奏稍有先后，保留原有间距和数量关系。', 22],
];

// These operate solely on a known camera movement; the rule cannot add it.
const motion = {
  push: [/推进|微移|逼近|地质速度|推近/, '循原轴线推进，近层轮廓先移出一小段，落幅把注意力收在主体最清晰的一处。'],
  pull: [/(?<!不)目送|放远|撤离|还给天地/, '沿原轴线拉开，让主体所占比例逐渐缩小，落幅仍能认出起始位置和周围空间的关系。'],
  static: [/固定时长|静止的时长|静止锚点|静止的收尾|静止的升级|静帧留白|纹丝不动的纪律|镜头不动|天亮的静止|收场的一秒安静/, '把构图边缘固定作参照，先留出观察时间，落幅与起幅保持相同的空间关系。'],
  lateral: [/横移|平移|平行|侧向|侧移/, '保持原横向速度，用近层与远层的位移差揭示纵深，让主体轮廓持续可读。'],
  tracking: [/跟随|跟拍|尾随|追踪|同行段|随队记者|赴约的护送|同跑者的呼吸位|逃亡的贴身/, '沿既定方向与主体同速跟进，在前方留出行进空间，转折时让主体先行半拍。'],
  aerial: [/大直线|地理|高度纪律|高度即冷漠|尺度|三层纵深|垂直压迫构图/, '让地表上一处固定轮廓贯穿画面，以它与主体的比例关系交代真实尺度。'],
  steadicam: [/速度纪律|平滑的绕障|贴近观察微移/, '保持平滑的移动，起落幅逐渐收放速度，主体与画框的距离连续变化。'],
  handheld: [/呼吸级|晃动纪律|晃动的欢乐频率|手持的晃|余波级晃动|手持的脏|呼吸绑定|速度纪律/, '让手持的微小起伏跟住动作节奏，关键变化发生时稳住主体边缘。'],
  orbit: [/环绕|旋转/, '沿原弧线让前后层次依次错开，环绕中主体重心和画面高度保持稳定。'],
  pan: [/水平对摇|揭示的回望/, '按原横摇方向带出空间关系，保持地平线水平，让落幅的主体先于镜头停稳。'],
  tilt: [/垂直坠落|升降/, '沿原俯仰方向逐层交代高度，中段保持垂直线条稳定，落幅仍可辨认主体尺度。'],
  establishing: [/定场|三分法留白|层理作为画面主结构/, '先用最清晰的边界交代空间，再让视线读到主体与环境的比例。'],
};
// The title locates a technique. Its body must also supply the visible
// region or the order of events. If the source changes, skip that operation
// instead of moving its expression to a different part of the face.
const performance = [
  [/吞咽泄露/, /一次吞咽/, '对视中留住一次短促的吞咽，动作过后视线仍落在原处。'],
  [/吞咽滚动/, /喉结.*频繁吞咽/, '让喉部连续吞咽时的起落清楚可辨，每次落回后留出短暂间隙。'],
  [/抽搐特写/, /眼睑.*嘴角/, '保留眼睑或嘴角刚要动作又收住的一瞬，让已有的表情变化保持不完整。'],
  [/平滑过渡/, /平滑连续/, '让面部由原有状态连续过渡，最初的神情退去时仍看得到下一种表情形成的过程。'],
  [/退潮特写/, /眉毛回落.*视线撤离/, '让眉梢回落先于视线撤离，等这次期待收回再落幅。'],
  [/返回时差/, /认不出/, '视线回到原处时，眼神先留一瞬茫然，稍后再显出认出的反应。'],
  [/解冻微动/, /眨眼/, '面部静止后留住第一次轻微眨眼，眼睑重新抬起时其余表情才恢复。'],
  [/点亮特写/, /瞳孔重新聚焦/, '留住目光由涣散转为集中的一瞬，等注视点稳定后再收尾。'],
  [/磕牙特写/, /下颌.*小幅震动/, '把紧张集中到下颌短促而细密的颤动，唇线短暂失稳后恢复原来的状态。'],
  [/点火瞬间/, /眉毛.*呼吸/, '让眉梢先挑起，表情在下一次换气时展开，峰值后留住放松的过程。'],
  [/空镜对照/, /动作.*面部零状态/, '保持面部近乎静止，让原动作照常继续，用两者的节奏差传达空洞感。'],
  [/对抗睁眼/, /收紧.*雨水/, '在雨水触到脸时保留眼周收紧的一瞬，睁眼后仍维持既定视线。'],
  [/下颌巡逻/, /下颌角.*咬肌/, '把注意力留在下颌线，咬肌短暂绷紧后收住，保持原有口型。'],
  [/眉压眼/, /眉压眼.*收窄/, '眉头下压时让眉间的竖纹和逐渐收窄的目光同时可见，保持原来的视线方向。'],
  [/凝视存档|凝视出口|凝视锚定/, /长时间.*凝视|超长凝视|长时间锚定/, '让目光持续停在原有注视点，保留动作结束后视线仍未移开的那段时间。'],
  [/凝视中近景/, /眼睛齐平/, '保留目光与周围空间的距离感，眼神发生微小变化时仍能辨认面部轮廓。'],
  [/凝视特写/, /眉与眼睑/, '让眉头的轻微上提与眼睑的下垂同时可见，把反应留在眼周。'],
  [/低位视线/, /视线的低位/, '保持原有视线高度，视线朝下时留出眼睛到注视点之间的空间。'],
  [/三开定格/, /眉、眼、嘴.*定格/, '等抬眉、睁眼和张口的反应达到峰值，再短暂停住这个表情，随后自然回落。'],
  [/决堤特写/, /下睑缘.*第一滴泪/, '留住下眼睑边缘泪光聚起的过程，原动作出现落泪时看清第一滴泪离开眼缘的一刻。'],
  [/泪光悬空/, /下睑缘.*不坠落/, '把细小的泪光留在下眼睑边缘，眼神变化时仍保持泪光悬住的状态。'],
  [/捂嘴确认/, /手捂住嘴.*指缝/, '手遮住嘴部后，保留指缝间嘴角的微小变化和眼周的笑意。'],
  [/杜兴特写/, /下睑提升.*鱼尾纹/, '笑意出现时保留下眼睑的轻微上提和眼角细纹，笑容回落时让眼周慢一步松开。'],
  [/皱鼻特写/, /鼻梁.*横向皱褶/, '鼻梁收紧时先看清横向细纹，再看鼻唇沟怎样随之加深和放松。'],
  [/鼻翼特写/, /鼻翼.*扩张收缩/, '让鼻翼随原有呼吸轻轻张开再收回，连续起伏时保持鼻梁相对稳定。'],
  [/上白特写/, /上睑.*眼白/, '保留上眼睑骤然抬起的一瞬，让虹膜上方露出的一线眼白清楚可见。'],
  [/微小停顿|停顿半拍/, /日常动作.*停顿/, '原动作进行到一半时留出短暂停顿，恢复时仍从刚才停下的位置接续。'],
  [/间隙停留/, /应答前.*沉默/, '把注意力留在反应出现前的间隙，让神情尚未改变的时间也能被看见。'],
  [/泄露捕捉/, /注意力被占用/, '保留专注于原动作时短暂流露的表情，动作仍在继续时神情已经收住。'],
  [/急停真心/, /突然归零/, '让原本密集的表情变化突然停住，停下后的第一处细小反应保留完整。'],
  [/断电时序/, /眼睛、嘴、整张脸/, '目光先失去支撑，嘴角随后松下来，最后才让整张脸的紧张感散去。'],
  [/单侧特写/, /单侧.*嘴角|嘴角.*单侧/, '只让一侧嘴角轻轻收紧，保留同侧面颊的浅凹，另一侧唇线维持原状。'],
  [/单通道特写/, /嘴角或.*眼睛/, '让原有表情中先动的一处保持清晰，嘴角和眼睛只取一处变化，另一处维持原状。'],
  [/分区特写/, /眉毛.*嘴角.*都可辨认/, '眉头收紧时仍能看清嘴角的笑意，让两处相反的表情在同一画面里并存。'],
  [/归零特写/, /肌肉.*归零/, '保留脸上最后一点肌肉张力慢慢消退的过程，放松后让面部维持平静。'],
];

function performanceDetail(technique, meta) {
  const rule = performance.find(([title, evidence]) => title.test(technique.title) && evidence.test(technique.action));
  if (!rule) return '';
  const cues = meta.visible || meta.cues || '';
  if (/捂嘴确认/.test(technique.title) && !/手.{0,6}(?:遮|捂|掩).{0,4}(?:嘴|口)|捂嘴|掩口/.test(cues)) return '';
  if (/嘴|唇|张口|下颌/.test(rule[2]) && /口罩|只(?:见|拍|露出)?眼部|仅(?:见|拍|露出)?眉眼|下半脸被遮/.test(cues)) return '';
  return rule[2];
}

function movingSubject(meta) {
  return /走|跑|掠过|追|行进|飞行|前行|游动|移动|跟随|奔|行驶|穿过|前进|离开|转身|沿路|倒放|远去|穿行|逆行|walk|drive|fly|swim|running|moving/i.test(meta.action || meta.cues);
}

// Restrictive language in the source takes precedence over a bare verb.
// "永不加速" must never supply an acceleration cue to the phase detector.
function prescribedPace(action, meta) {
  const fixed = /恒定|匀速|恒速|速度(?:永不改变|不变)/.test(action);
  const noFaster = /(?:永不|不许|不应|不得|不能|不|拒绝|禁止|避免)[^，。；、]{0,12}(?:加速|提速)/.test(action);
  const noSlower = /速度不减|(?:永不|不许|不应|不得|不能|不|拒绝|禁止|避免)[^，。；、]{0,12}(?:减速|降速)/.test(action);
  if (!fixed && !noFaster && !noSlower) return null;
  const request = meta.rawCamera || '';
  if ((fixed && /加速|提速|减速|降速|变速|缓入|缓出/.test(request))
      || (noFaster && /加速|提速|缓入/.test(request))
      || (noSlower && /减速|降速|缓出/.test(request))) return '';
  if (fixed || (noFaster && noSlower)) {
    const slow = /极慢|缓慢/.test(action);
    if (slow && meta.camera?.speed === 'fast') return '';
    if (slow && !/每秒|\d+\s*m\/s/iu.test(request)) {
      return '让相邻画面之间的位移小而均等，细微变化发生时仍维持原速度，留出看清轮廓的时间。';
    }
    return '让画框边沿的参照连续匀速滑过，画内动作越急，镜头速度越要稳定。';
  }
  if (noSlower) {
    return /真实速度/.test(action)
      ? '跟住主体已有的真实步调，动作经过画面中心时也保持同样的跟随节奏。'
      : '让原有移动节奏贯穿连续动作，关键变化出现后仍按原来的速度行进。';
  }
  if (/等待与停顿/.test(action) && !/匀速|恒速|每秒|恒定|速度不变|constant/i.test(request)) {
    return '起幅只留细小的位移，随后收住机位，把等待的时间留给画内原有的变化。';
  }
  return '沿原有轨迹保持克制，画面变化时跟住既定节奏，取景边缘仍按原来的速度移动。';
}

// Preserve the relative order of the visible speed changes in the source.
// Rig, direction, distances and any explicitly timed movement stay upstream.
// A pause belongs to the camera, never to the person being followed.
function movementPhases(action, meta) {
  if (meta.camera?.speed || /匀速|恒速|速度不变|同速|等距|恒距|加速|减速|变速|急停|缓入|缓出|每秒|\d+\s*m\/s|constant/iu.test(meta.rawCamera || '')) return '';
  const clauses = action.split(/[；。]/u)[0].replace(/（[^）]*）/gu, '').split(/[，、]/u);
  if (clauses.length < 2) return '';
  const [a,b,c] = clauses;
  const slow = /慢|减速/;
  const fluid = /流畅|轻快/;
  const stop = /静止|停顿/;
  if (slow.test(a) && stop.test(b) && c) {
    return '先把位移收小，留一瞬让画框边界稳定，再沿原路线极轻地继续移动。';
  }
  if (slow.test(a) && slow.test(b)) {
    return /更慢/.test(b)
      ? '起幅就把移动放缓，随后再减速一级，落幅仍保留细微的透视变化。'
      : '开头靠细小位移建立距离感，进入第二段时让相邻画框的边缘只差一点。';
  }
  if (stop.test(b)) {
    if (/精确/.test(a)) return '移动时让关键细节落在画框内相同位置，随后稳住这处位置，留给画内动作继续。';
    if (/跟随/.test(a) && movingSubject(meta)) return '前段跟住主体的步调，随后机位停住，让主体在稳定的边界内继续原有动作。';
    if (/追逐|奔跑/.test(a) && movingSubject(meta)) return '先跟上主体的位移，再把移动收至近乎静止，让取景边缘的变化逐渐消失。';
    return '开头保持流畅移动，随后收住机位，留一段稳定构图看清原有变化。';
  }
  if (slow.test(a) && /轻快|加速/.test(b)) return '前段放慢位移，变化出现时只提速一次，画框重心保持在原有主体。';
  if (slow.test(a) && fluid.test(b)) {
    return /跟随/.test(b) && movingSubject(meta)
      ? '开头移动稍慢于主体，给前方留出空间，随后跟上原有步调，收住两者的距离差。'
      : '从几乎察觉不到的位移开始，逐渐转成连贯移动，保持原方向和画框高度。';
  }
  if (fluid.test(a) && slow.test(b)) {
    if (/目送|放手/.test(b) && movingSubject(meta)) return '前段顺着主体移动，随后逐渐落后，给它留出继续移动的空间。';
    if (/贴近/.test(b)) return '移动先保持流畅，主体细节变清晰时开始减速，让细节稳定地留在画框内。';
    if (/压迫|揭示/.test(b)) return '先沿原方向平滑行进，重要轮廓显露时减速，让视线有时间落在那条边界上。';
    return /极慢/.test(b)
      ? '先让取景边界连续滑过，随后把位移压至极小，保留一段清晰可读的落幅。'
      : '从轻快的移动转为缓慢跟随，保持主体清楚，落幅仍能感到画面在缓缓移动。';
  }
  if (slow.test(a) && /梦幻/.test(b)) return '前段移动极轻，随后把连续的位移放开一点，视线始终留在原主体。';
  if (/紧张/.test(a) && slow.test(b)) return '起幅的位移短而紧凑，随后放慢到只看得出边界微移，主体位置始终可辨。';
  return '';
}

// Camera labels are not evidence of a technique. Use the source line's
// actual pace, framing and relationship to the subject. Never copy its
// cast, lens numbers, absolute timing, scenery or forbidden motions.
function motionDetail(mode, meta, technique, fallback) {
  const { title, action } = technique;
  const { rawCamera = '', cues = '' } = meta;
  const fixedSpeed = /匀速|恒速|恒定|不变|constant/.test(rawCamera);
  const fixedDistance = /距离不变|恒距|同速|等距/.test(rawCamera);
  if (mode === 'steadicam' || mode === 'handheld') {
    if (/速度纪律/.test(title)) {
      if (/真实|奔跑|跟随剑招|战术移动|追逐/.test(action) && !movingSubject(meta)) return '';
      const constrained = prescribedPace(action, meta);
      if (constrained !== null) return constrained;
      if (fixedSpeed || fixedDistance || /同速|每秒|\d+\s*m\/s|加速|减速|变速|缓入|缓出/iu.test(rawCamera)) {
        return '按本镜规定的移动速度执行，用画框边缘的连续位移交代节奏，主体轮廓保持清晰。';
      }
      const sequence = movementPhases(action, meta);
      if (sequence) return sequence;
      if (/晃动幅度与动作/.test(action)) return '让手持的起伏随画内动作强弱自然收放，只有原动作最急时画框才出现明显位移。';
      if (/真实速度|速度真实|真实匹配|真实节奏|真实奔跑/.test(action)) return '移动始终跟住原动作的真实速度，动作稍缓就收小位移，主轮廓始终清楚。';
      if (/等待与停顿|不被察觉/.test(action)) return '把移动压到刚好能看出透视变化的程度，落幅顺势收缓，主体始终清晰。';
      if (/静止|接近静止/.test(action)) return '让画内动作先结束，再把移动收至近乎静止，保留落幅时的空间关系。';
      if (/加速|轻快|中速/.test(action) && !/缓慢|极慢|慢速/.test(rawCamera)) return '在原动作展开处顺势提速，转折时收小位移，使每次速度变化都跟得上主体。';
      if (/缓慢|极慢|减速|慢（/.test(action)) return '在主体变化前留出从容的移动，关键细节出现时收缓，落幅把它留在画内。';
    }
    if (/几乎静止.*轻微起伏.*晃动/.test(action)) {
      return '先让画框边缘接近静止，动作展开时再带出轻微起伏，幅度只随本镜已有动作增强。';
    }
    if (/快频率/.test(action)) return '手持起伏保持小幅而轻快，让画框边缘带出节奏，中心轮廓始终清楚。';
    if (/呼吸级|频率低|幅度频率全降/.test(action)) return '让画框边缘只保留低频微幅起伏，主体变化的一瞬先稳住中心。';
    if (/平滑流畅地绕过/.test(action) && /遮挡|转角|绕过/.test(cues)) return '沿原轨迹滑过遮挡边缘，减小转向幅度，主体重新露出时位置与速度都接得上。';
  }
  if (mode === 'orbit') {
    if (/螺旋|逐层展开/.test(action)) return '以主体为圆心沿原弧线移动，先让近层错开，再依次露出后方关系，落幅仍能对上起幅的中心。';
    if (/前景参照物/.test(action) && /前景|近处/.test(cues)) return '让前景轮廓随环绕依次入画出画，主体留在转动中心，远层逐渐展开。';
    if (/圆心|轴心|半圈|半环绕/.test(action)) return '沿原弧线环绕，保持主体在圆心的位置，让背景的位移交代转过的角度。';
  }
  if (mode === 'push' && /毫米级|极低速|克制的推近/.test(action)) {
    return '把推进压到一眼难以察觉的程度，借画框边缘的缓慢外移交代距离缩短。';
  }
  if (mode === 'tracking') {
    if (/倒放/.test(title) && !/倒放|逆向/.test(cues)) return '';
    if (/停在原地.*跑远|追一半.*放弃/.test(action)) {
      if (fixedDistance || fixedSpeed || /全程跟|始终跟|持续跟|一直跟|紧跟到底/.test(rawCamera)) return '';
      return '开头只跟住主体一小段，随后机位停住，让主体继续原来的动作，画框边缘留在原处。';
    }
    if (/方向相反/.test(action)) return '跟准原有逆向运动，把身旁稳定的参照留在画中，交代运动方向与位移的关系。';
    if (/同速|恒定|保持在人物身旁/.test(action) || fixedDistance) return '跟随主体维持原有距离，主体在画中相对稳定，让周围轮廓的流动交代速度。';
    if (/前方空间|正前方|前方是/.test(action)) return '沿主体的前进方向跟拍，始终留出前方空间，保留可判断距离的边缘参照。';
    if (/夹|挤过去|穿过|障碍/.test(action)) return '贴住原有行进路线，让沿途的遮挡滑过画框边缘，持续留住主体前进的位置。';
    if (/慢半拍|跟不上/.test(action)) return '主体先给出方向，镜头晚半拍接住，转向时保留这一点动势差。';
    if (/细节同框|物理细节/.test(action)) return '沿既定路线跟拍，移动时保留完整轮廓和关键细节，两者始终能够互相对照。';
  }
  if (mode === 'lateral' && /同向同速/.test(action)) return '保持与主体同向同速的侧移，让主体在画面里相对静止，背景向后流过。';
  if (mode === 'aerial' && /前景地貌/.test(action)) return '保持原有飞行高度，让近层边界、中层主体、远端背景依次展开，三个层次始终能分清。';
  if (mode === 'static' && /等待观众|认出|稳住|空白拍|多停/.test(action)) return '起幅先让视线落在稳定的参照处，等细节自己显出，收尾时保持相同构图。';
  if (mode === 'establishing' && /一动不动/.test(action)) return '稳住取景边缘，把时间留给画面中最小的已有变化，让观众自己发现它。';
  return fallback;
}

function spatialExercise(mode, meta, technique) {
  const { title, action } = technique;
  const fast = meta.camera?.speed === 'fast';
  if (mode === 'static' && /固定时长/.test(title) && /看似静止/.test(action)) {
    return '取画框边缘的一处轮廓作标尺，起落幅始终对齐，让原有的细微变化自己显出来。';
  }
  if (mode === 'push' && !fast && /缓慢推向/.test(action) && /空镜推近/.test(title)) {
    return '保留原推进轴线，让四周边界缓慢退向画框外，落幅把视线收在原来的注视点。';
  }
  if (mode === 'push' && !fast && /推进速度要低于/.test(action) && /流动|飘|波动|起伏|移动|涌|掠过/.test(meta.cues)) {
    return '使前推的位移小于画内原有的流动，近处边缘先滑过，远处的层次稍后才展开。';
  }
  if (mode === 'pull' && /还给天地/.test(title) && /缩小/.test(action)) {
    return '沿原路线拉远，让起幅的主体逐渐缩小，周围空间逐步接回画面，仍能认出最初的位置。';
  }
  if (mode === 'aerial' && /高度纪律/.test(title) && /纹理可读/.test(action)) {
    return '让地表纹理保持可读，同时把主要轮廓收进周围环境，留下足以判断高度的大小差。';
  }
  if (mode === 'lateral' && /巡逻式平移/.test(title) && /直线/.test(action) && !/加速|减速|弧/.test(meta.rawCamera)) {
    return '沿原方向直线横移，以前后层位移快慢的差别交代纵深，让画面边界连续滑过。';
  }
  if (mode === 'handheld' && /呼吸级手持/.test(title) && /几乎看不出晃/.test(action) && !fast && !/剧烈|颠簸/.test(meta.rawCamera)) {
    return '把手持起伏压到画框边缘才看得见的幅度，主体中心持续稳定。';
  }
  if (mode === 'steadicam' && !/匀速|恒速|速度不变/.test(meta.rawCamera) && /运动必须"不被察觉"/.test(action) && !fast) {
    return '保持原来的移动路线，起幅缓入，落幅缓出，让主体到画框的距离连续变化。';
  }
  if (mode === 'establishing' && /三分法留白/.test(title) && /先看懂/.test(action)) {
    return '先让环境的界线完整可读，再用主体所占的面积交代空间尺度，保留原有构图。';
  }
  if (mode === 'tracking' && /跟随逻辑/.test(title) && /慢半拍跟上/.test(action)
      && movingSubject(meta)) {
    return '转向时先让主体给出方向，镜头稍后跟上，始终留出它前方的行进空间。';
  }
  return '';
}

// Use the card's own check most closely related to the actual technique.
// These source excerpts go only to the selector, never to the render request.
function bestCheck(checks, text) {
  const pairs = new Set(Array.from(text.slice(1), (_, i) => text.slice(i, i + 2)));
  const overlaps = line => Array.from(pairs).filter(pair => line.includes(pair)).length;
  return checks.map(check => ({ check, score: overlaps(check) }))
    .sort((a, b) => b.score - a.score)[0]?.check || '';
}

function rhythmOf(beats, kind) {
  // Keep a single qualitative timing note on the primary operation. Absolute
  // times belong only to the approved shot. Secondary operations follow it.
  const lead = beats[0]?.end;
  const tail = 1 - beats.at(-1)?.start;
  if (!(lead > 0 && tail > 0)) return '';
  const focus = kind === 'performance' ? '反应' : '变化';
  if (lead >= 0.35) return '起幅多留一拍，等' + focus + '出现。';
  if (tail >= 0.34) return '落幅多停一拍，看清' + focus + '之后的细节。';
  if (tail < 0.16) return '收尾只留短短一拍。';
  if (lead <= 0.21) return '起幅短，留足中段看清' + focus + '。';
  return '中段展开' + focus + '，落幅稍作停留。';
}

// Keep the borrowed spatial relation and choose its visual reference in
// this shot. No new movement, focus transfer, absolute speed or timing.
function contextualMotion(mode, action, base) {
  const haze = /薄雾|雾气|雾层|烟尘/.test(action) && /退|薄|散|移|流动|飘/.test(action);
  const transmitted = /透光|透亮|半透明|透入|光[^，。；]{0,8}穿/.test(action);
  const wave = /涟漪|水纹|波纹/.test(action) && /散开|扩散|扩开|变宽|荡开/.test(action);
  const impact = /坠落|坠水|坠入|滴落|落水|落入|落下|下坠/.test(action) && /水面|水纹|涟漪|水中|落水|坠水/.test(action);
  const wind = /阵风|风吹|微风|随风|风[从自由]|气流/.test(action);
  if (mode === 'push') {
    if (haze) return '沿原轴线前推，让近处雾边先滑过画框，雾后刚露出的轮廓留在原方向，分清机位和雾层各自的移动。';
    if (transmitted) return '沿原轴线推进，用受光边缘向画框外的位移交代靠近，落幅仍看得出明暗交界。';
    if (wave && !impact) return '沿原轴线前推，把起波处稳在原构图位置，移近的幅度小于波纹向外展开的幅度。';
    if (wind) return '循原方向推进，前层掠过画框时保留后层受风位置，使机位的位移与起伏方向可以区分。';
  }
  if (mode === 'static') {
    if (wind && (!impact || /阵风|风吹|微风|随风|风[从自由]|气流/.test(action.split(/[，。；]/u)[0]))) return '固定机位，以构图边沿的稳定轮廓为标尺，让受风处依次偏移再回位，画框不跟着起伏。';
    if (impact) return '固定机位，起幅就为下落路径和触水位置留足空间，触水时画框边缘仍与起幅对齐。';
  }
  if (mode === 'pull') {
    if (impact) return '沿原轴线后拉，保留下落的起点，逐步把触水处和四周水面纳入同一构图。';
    if (wave) return '沿原轴线拉开，保持起波处在原来的画面位置，给向外扩开的波纹留出更多空间。';
  }
  return base;
}

function adaptTechnique(skill, meta, motionOnly = false) {
  const options = [];
  const acting = skill.domain === 'acting';
  const sameEmotion = skill.emotions.some(e => (meta.emotions || [meta.emotion]).includes(e));
  if (acting && (!sameEmotion || !meta.subject?.faceVisible)) return null;
  const cues = meta.cues || '';
  const action = meta.action || '';
  const restrained = /强忍|忍住|压抑|憋回|隐忍|克制|含泪|suppress/i.test(meta.rawMood + ' ' + action);
  if (acting && /^微表情_压抑/.test(skill.file) !== restrained && /^(joy|grief)$/.test(skill.emotions[0])) return null;
  if (acting && skill.emotions.includes('rainy-night') && !/雨|rain/i.test(cues)) return null;
  const mode = meta.cameraMode || 'any';
  const sourceMode = skill.camera_modes[0];
  const exactMode = mode === sourceMode || meta.camera?.support === sourceMode;
  // Mismatched camera rigs can only contribute independent optical, spatial
  // or temporal operations. They never grant a change in direction or rig.
  for (const t of skill.techniques || []) {
    if (!(t.title && t.action && Number.isInteger(t.line)) || (t.requiresPerson && !meta.subject?.hasPerson)) continue;
    function add(kind, instruction, weight) {
      const camera = kind === 'camera' || kind === 'geometry';
      if (motionOnly && !camera) return;
      // An action actually performed in this shot is more informative than
      // a recurring background detail (e.g. haze on the horizon).
      const inAction = photograph.some(([name, , cue]) => kind === name && cue.test(meta.action || ''));
      if (camera) {
        instruction = contextualMotion(mode, action, instruction);
        if (cameraOperationConflict(mode, meta.camera || {}, meta.rawCamera || '', instruction)) return;
      }
      options.push({ kind, instruction, weight: weight + (inAction ? 12 : 0), sourceTechnique: t, exactMode });
    }
    if (acting) {
      if (/吞咽泄露/.test(t.title) && !/对峙|对视|吞咽|沉默/.test(cues + meta.rawMood)) continue;
      const instruction = performanceDetail(t, meta);
      if (instruction) {
        const explicit = /停顿半拍/.test(t.title) && /战栗|不祥预感|不寒而栗|shiver/i.test(meta.rawMood);
        add('performance', instruction, explicit ? 34 : 20);
      }
      continue;
    }
    for (const [kind, source, trigger, instruction, weight] of photograph) {
      if (!trigger.test(cues) || !source.test(t.title)) continue;
      if (['arrival', 'contact', 'reaction'].includes(kind) && !meta.subject?.hasPerson) continue;
      if (kind === 'distance' && (!meta.subject?.hasPerson || !/靠近.{0,10}退|退.{0,10}靠近/.test(cues))) continue;
      if (['attention', 'withdrawal'].includes(kind) && (!sameEmotion || !meta.subject?.faceVisible)) continue;
      if (kind === 'order' && /队列的缓慢|队列的同行/.test(t.title) && !meta.subject?.hasPerson) continue;
      if (kind === 'texture' && /手艺的特写/.test(t.title) && (!meta.subject?.hasPerson || !/手工|工艺|手艺|手部/.test(cues))) continue;
      if (kind === 'depth' && !/纵深|前景|近处.{0,40}远处|foreground|horizon/i.test(cues)) continue;
      if (kind === 'ripple' && !/扩散|扩开|扩展|散开|荡开|变宽|推开|推向四周|一圈|ripples? spread/i.test(meta.visible)) continue;
      if (kind === 'impact' && !/落[地水]|坠|撞|冲击|滴落|反弹|回弹|impact|splash|drop/i.test(meta.visible)) continue;
      if (kind === 'focus' && (meta.camera?.focus !== 'transfer' || /全程锁焦|禁止(?:拉焦|转焦|移焦)|焦点(?:保持)?不变/.test(meta.rawCamera))) continue;
      if (kind === 'wind' && !/阵风|风向|风吹|微风|随风|风过|风起|起风|风[从自由]|气流|\bwind\b/i.test(meta.visible)) continue;
      if (kind === 'obstruction' && !/遮挡|转角|掠过.{0,5}(?:前景|镜头)|镜头穿过/.test(cues)) continue;
      if (kind === 'reflection' && !visibleReflection(meta.visible ?? '')) continue;
      if (kind === 'contact' && /减速.*不停机|减速不停留/.test(t.action)) {
        add(kind, '让手部与接触处同时可见，接触前后的动作连贯，视线跟完整个交接过程。', weight);
      } else if (kind === 'veil' && /雾/.test(cues) && /退|散|移|流动|飘/.test(action) && /颗粒、轨迹、透光性/.test(t.action)) {
        add(kind, '沿已有雾层的移动方向显出透光差别，近处轮廓先变清，远层仍留一道灰阶。', weight + 4);
      } else if (kind === 'wind' && /叶背|翻叶|叶片翻|树叶翻/.test(cues) && /叶背/.test(t.action)) {
        add(kind, '沿既定风向让叶缘依次翻起，叶背短短一闪，先动的一层刚回落，下一层才接住这阵风。', weight + 12);
      } else if (kind === 'light' && /光影的时间表演/.test(t.title) && /光[^，。；]{0,10}(?:扫过|掠过|移动|扫亮)|扫亮/.test(action)) {
        add(kind, '让亮暗交界沿原光向扫过已有轮廓，亮区停下时保住暗部的层次，避免整幅同时变亮。', weight + 5);
      } else if (kind === 'light' && /透过|半透明|透光|穿透|透入/.test(action)) {
        add(kind, '让透亮先出现在薄处的边缘，再向内部铺开，亮部仍有纹理，原本背光的部分留暗。', weight + 5);
      } else if (kind === 'reflection' && /涟漪|波纹|水纹/.test(action) && /复原|重组/.test(t.action)) {
        add(kind, '用水面尚未起伏处作参照，波纹经过时让倒影偏折，等水面复平再看清同一处。', weight + 19);
      } else if (kind === 'impact' && /(?:坠|落|滴|掉|砸|触)(?:入|进|到|在|上)?水|(?:坠落|滴落|落下|下坠)[^。；]{0,18}(?:水面|水纹|涟漪)/.test(action)) {
        add(kind, '坠落时注意主体与水面的间距，触水一瞬只在落点局部起伏，余波沿水面自然散开。', weight + 9);
      } else add(kind, instruction, weight);
    }
    // A neutral camera exercise only borrows a documented relation between
    // boundaries, speed and scale. Its direction must already be explicit.
    const exercise = spatialExercise(mode, meta, t);
    if (exercise) add('geometry', exercise, 15);
    const move = motion[mode];
    if (!exercise && move && move[0].test(t.title) && (sameEmotion || exactMode || skill.type === meta.type)) {
      if (/速度纪律/.test(t.title) && !exactMode) continue;
      if (mode === 'steadicam' && meta.camera?.speed === 'fast' && /缓慢|极慢|低于/.test(t.action)) continue;
      if (mode === 'push' && /线列推进/.test(t.title)) continue;
      if (mode === 'push' && meta.camera?.speed === 'fast' && /缓慢|极慢|静止/.test(t.action)) continue;
      if (mode === 'tracking' && !movingSubject(meta)) continue;
      if (mode === 'static' && /固定时长|镜头不动|纹丝不动/.test(t.title)) {
        add('camera', '构图边缘从起幅到落幅始终对齐，给第一处变化留出等待，再让画内余动自然收住。', 17);
        continue;
      }
      const execution = motionDetail(mode, meta, t, move[1]);
      if (execution) add('camera', execution, exactMode ? 14 : 10);
    }
  }
  const best = options.sort((a, b) => b.weight - a.weight || a.sourceTechnique.line - b.sourceTechnique.line)[0];
  if (!best) return null;
  const { sourceTechnique, ...operation } = best;
  const { title, line, action: body } = sourceTechnique;
  const evidence = {
    line, title, action: body,
    beats: skill.beats.map(({ start, end, text }) => ({ start, end, text })),
    check: bestCheck(skill.blocks.qc, title + ' ' + body),
  };
  return { ...operation, title, line, evidence, rhythm: rhythmOf(skill.beats, operation.kind) };
}

module.exports = { adaptTechnique };
