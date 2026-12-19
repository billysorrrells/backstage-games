// The reference photographs set the tops. Trousers, footwear and details
// below the crop are original stage costumes. Body dimensions are visual only.
const tones = [
  ['#ffc59c','#bf7155'], ['#e6a071','#a35641'],
  ['#b6714c','#783c32'], ['#975535','#592e2a']
]

// garment, fabric, trousers, accent, build, height, skin palette, detail
const designs = {
  'joe-rogan':          ['tee',    '#20202a','#242433','#ff9627',1.23,1,1,'saucer'],
  'big-jay-oakerson':   ['tee',    '#292733','#3a455b','#eeeeea',1.36,1.01,0,'gloves'],
  'luis-j-gomez':       ['tank',   '#242936','#23242e','#ffca35',1.04,1.00,1,'bare'],
  'steve-rannazzisi':   ['jacket', '#263551','#957256','#bcbec5',1.03,1.02,0],
  'dave-smith':         ['jacket', '#292730','#486384','#5b6171',.94,1.03,1],
  'ari-shaffir':        ['jacket', '#ad2637','#383744','#1d2635',.90,1.08,1],
  'dan-soder':          ['tee',    '#59613c','#485875','#f0d6a6',1.02,1.08,0,'pocket'],
  'mark-normand':       ['jacket', '#303956','#38618a','#555865',.96,.99,0],
  'joe-list':           ['jacket', '#313863','#815c42','#222435',.89,1.02,0],
  'bobby-kelly':        ['leather','#333440','#202333','#efaa49',1.25,.94,0],
  'zac-amico':          ['singlet','#3d1b33','#1b1929','#fa3460',1.44,1.01,0,'ring'],
  'jim-norton':         ['tee',    '#272530','#5a6570','#eff0f4',.97,.95,0,'pocket'],
  'anthony-cumia':      ['plaid',  '#617fb8','#212b43','#dcecff',1.07,1.00,1],
  'brendan-sagalow':    ['plaid',  '#244f92','#434762','#ed5553',1.14,1.02,0],
  'mike-cannon':        ['hood',   '#27445d','#253246','#f1bc3c',1.00,1.01,0,'badge'],
  'naim-ali':           ['hood',   '#31313c','#384c6e','#aeec62',1.04,1.03,3],
  'dru-montana':        ['hood',   '#242936','#74624a','#7eea70',1.06,.98,0,'badge'],
  'kerryn-feehan':      ['hood',   '#383547','#719cc4','#fffadc',.87,.97,0,'letter'],
  'kim-congdon':        ['overall','#272833','#333243','#ffecce',.84,.95,1],
  'josh-adam-meyers':   ['jacket', '#9a9caa','#343343','#1d2433',.98,1.05,1],
  'tony-hinchcliffe':   ['vest',   '#85a936','#242938','#161928',.88,.99,0],
  'annie-lederman':     ['tank',   '#ce8956','#624851','#ffeac2',.84,1.01,0,'floral'],
  'alex-scarlato':      ['tank',   '#834592','#212339','#ffc43b',.89,.96,1,'chain'],
  'mike-harrington':    ['tee',    '#753b3c','#355475','#f1bb79',1.04,1.03,1,'straps'],
  'tim-dillon':         ['hood',   '#242633','#273041','#f93746',1.37,1.02,0,'stripe'],
  'bert-kreischer':     ['tank',   '#932d3a','#536688','#ffcf6c',1.30,1.05,1,'party'],
  'tom-segura':         ['jacket', '#8d9099','#34364a','#252630',1.13,1.02,1],
  'tim-butterly':       ['tee',    '#1f2132','#546885','#32d9e2',1.02,1.01,0,'stripe'],
  'shane-gillis':       ['tee',    '#242936','#637797','#f7bc41',1.26,1.08,0,'sport'],
  'mike-rainey':        ['tee',    '#222531','#434352','#f56645',1.11,.99,1,'ink'],
  'lemaire-lee':        ['tee',    '#2b3154','#373548','#91bcec',1.29,.97,3,'pocket'],
  'nate-marshall':      ['button', '#4a3972','#797086','#f5dd9d',1.06,1.05,2,'dots'],
  'shawn-gardini':      ['jacket', '#c68148','#4f647f','#c4bdc0',.94,1.04,0,'hood'],
  'chris-faga':         ['tee',    '#183139','#323744','#ebad63',1.09,1.01,1,'ink'],
  'christina-pazsitzky':['jacket','#b72851','#282437','#202134',.90,.98,0,'lapel'],
  'colum-tyrrell':      ['track',  '#db2639','#352f49','#fff0e0',1.00,1.01,0],
  'crack-amico':        ['jacket', '#fb702c','#9b3643','#211d2e',1.03,1.00,0,'chain'],
  'joe-derosa':         ['tee',    '#203452','#3a5b85','#f29366',1.19,1.00,0,'cassette'],
  'michael-ridley':     ['tee',    '#fff7eb','#283146','#ea315e',1.12,1.00,0],
  'ben-avery':          ['jacket', '#37432e','#1a2031','#ffd24e',.97,1.04,0],
  'jace-avery':         ['tee',    '#29283a','#8b6545','#f6b84d',1.24,1.03,0,'chain'],
  'devan-costa':        ['tee',    '#faf6ed','#583885','#ff912b',1.00,1.02,1,'sport'],
  'sam-tripoli':          ['tee','#2c3356','#3b4c66','#98c9ff',1.07,1,1,'badge'],
  'brad-williams':        ['leather','#292944','#325066','#0cc3e3',1.05,0.77,0],
  'ian-fidance':          ['jacket','#c89560','#323142','#202133',0.93,1.03,0],
  'kevin-ryan':           ['tee','#1b263e','#386099','#febe33',1.02,1,0,'pocket'],
  'h-foley':              ['button','#202d56','#3b4860','#f1f7fe',1.37,1.02,0,'floral'],
  'felipe-esparza':       ['jacket','#613528','#29293f','#181626',1.25,0.99,1],
  'jared-freid':          ['jacket','#393248','#3b465f','#f2d7b5',1.08,1.02,0],
  'dave-attell':          ['hood','#242335','#494e62','#ff6535',1.08,0.96,0],
  'tj-miller':            ['button','#f4eee0','#282138','#d52830',0.99,1.07,0,'bow'],
  'chloe-labranche':      ['tank','#f4e8e1','#505ba0','#aa1e66',0.86,0.98,0,'chain'],
  'mike-finoia':          ['tee','#758099','#304055','#f48849',1.1,0.99,0,'badge'],
  'katherine-blanford':   ['jacket','#60795c','#4369a3','#ffebcc',0.9,1.02,0,'lapel'],
  'james-donald-forbes-mccann':['jacket','#536079','#33364b','#ece2ca',1.05,1.03,0],
  'vinny-guadagnino':     ['tee','#242439','#657254','#fe9c63',0.98,1,1,'sport'],
  'krystyna-hutchinson':  ['hood','#383048','#364570','#e76db3',0.88,0.97,0,'letter'],
  'sienna-hubert-ross':   ['jacket','#262238','#212438','#fce0ba',0.87,1.01,1,'lapel'],
  'brendan-schaub':       ['hood','#343944','#33344e','#ff643d',1.23,1.08,1,'stripe'],
  'matt-mccusker':        ['button','#4d977c','#314474','#fbeabc',1.09,1.03,0,'dots'],
  'jamar-neighbors':      ['tee','#272539','#644775','#f3da22',1.01,1.01,3,'ink'],
  'aaron-berg':           ['tee','#212133','#576145','#ffce40',1.28,0.99,0,'ink'],
  'nina-kharoufeh':       ['track','#f6f2ec','#514572','#d18dde',0.91,0.97,1,'boxing'],
  'josie-marcellino':     ['jacket','#12aa5a','#222139','#171526',0.89,0.96,0,'varsity'],
  'christine-evans':      ['tank','#191823','#242334','#f44e50',0.91,0.99,1,'skankfest'],
  'rebecca-trent':        ['tank','#292332','#433457','#d92a43',0.96,1.01,0,'lanyard']
}

const wardrobe = new Map()
export function costume(id) {
  if (!wardrobe.has(id)) {
    const [top,shirt,pants,accent,build,height,tone,detail] = designs[id] || designs['dan-soder']
    const [skin,shadow] = tones[tone]
    wardrobe.set(id,{top,shirt,pants,accent,build,height,skin,shadow,detail})
  }
  return wardrobe.get(id)
}
