window.__ModuleLoader__.load({
  id:'dsh-blindspot',
  factory(require){
    const React=require('react')
    const h=React.createElement
    const ns='dsh-blindspot'
    const languages={en:'English',ko:'한국어','zh-Hans':'简体中文',hi:'हिन्दी',es:'Español',fr:'Français'}
    const rules=['missing','atomic','stale','text','persist']
    const dictionaries={
      "en":{
        automatic:"Automatic reminders",
        intro:"Add up to two relevant reminders per request, with any DSH model.",
        language:"Reminder language",
        auto:"Follow DSH",
        checks:"Implementation checks",
        checksNote:"Controls reminders and fallback diagnostics only. Approved file checks run separately.",
        pausedNote:"Automatic reminders are off. Choices below apply when turned back on or used in an approved session.",
        missing:"Incomplete lookups",
        missingDesc:"Separate empty lookups from errors before changing or deleting state.",
        atomic:"Database transactions",
        atomicDesc:"Group related writes to one database in a single transaction with rollback.",
        stale:"Late worker responses",
        staleDesc:"Check state, owner, and attempt so late replies do not overwrite work.",
        text:"Unicode text boundaries",
        textDesc:"Keep emoji and GB9c boundaries when slicing, and check Segmenter fallback.",
        persist:"Local save failures",
        persistDesc:"Confirm local storage commit before showing success or updating balances.",
        scope:"Applies to the next request. Checking files and proposing patches still require explicit approval.",
        loading:"Loading settings…",
        unavailable:"Settings are unavailable. Check that Blindspot is enabled.",
        readonly:"This profile is read-only.",
        saving:"Saving…",
        saved:"Saved",
        failed:"Could not save. Reload the settings and try again.",
        retry:"Retry"
      },
      "ko":{
        automatic:"자동 지침",
        intro:"요청에 맞는 구현 지침을 최대 두 개까지 모든 DSH 모델에 추가합니다.",
        language:"지침 언어",
        auto:"DSH 설정 따르기",
        checks:"구현 시 확인할 사항",
        checksNote:"지침과 대체 구현 진단만 제어합니다. 승인한 파일 검사는 별도로 실행됩니다.",
        pausedNote:"자동 지침이 꺼져 있습니다. 아래 선택은 다시 켜거나 승인한 세션에서 지침을 쓸 때 적용됩니다.",
        missing:"불완전한 조회 결과",
        missingDesc:"조회 결과로 상태를 바꾸거나 삭제할 때 정상 부재와 조회 실패를 구분합니다.",
        atomic:"데이터베이스 트랜잭션",
        atomicDesc:"같은 DB의 연관 쓰기를 한 트랜잭션으로 묶고 실패 시 롤백합니다.",
        stale:"워커의 지연 응답",
        staleDesc:"상태·소유자·시도 번호를 확인해 늦은 응답의 덮어쓰기를 막습니다.",
        text:"유니코드 문자열 경계",
        textDesc:"강조·자르기 시 이모지·결합 문자(GB9c) 경계와 대체 구현을 점검합니다.",
        persist:"로컬 저장 실패",
        persistDesc:"로컬 저장 확정을 확인한 뒤에 성공 표시와 잔액 변경을 화면에 반영합니다.",
        scope:"다음 요청부터 적용됩니다. 파일 검증과 교정안 제시에는 별도 승인이 필요합니다.",
        loading:"설정 불러오는 중…",
        unavailable:"설정을 불러올 수 없습니다. Blindspot이 활성화되어 있는지 확인하세요.",
        readonly:"읽기 전용 프로필입니다.",
        saving:"저장 중…",
        saved:"저장됨",
        failed:"저장하지 못했습니다. 설정을 다시 불러온 뒤 시도하세요.",
        retry:"다시 시도"
      },
      "zh-Hans":{
        automatic:"自动提示",
        intro:"在所有 DSH 模型中为每次请求添加最多两条相关提示。",
        language:"提示语言",
        auto:"跟随 DSH",
        checks:"实现检查",
        checksNote:"仅控制提示与回退诊断；已授权的文件检查仍会单独运行。",
        pausedNote:"自动提示已关闭。以下选择将在重新开启或获批会话中使用提示时生效。",
        missing:"查询结果不完整",
        missingDesc:"根据查询结果修改或删除状态时，区分结果为空与查询失败。",
        atomic:"数据库事务",
        atomicDesc:"将同一数据库中的关联写入放在同一事务中，失败时回滚。",
        stale:"工作线程的延迟响应",
        staleDesc:"检查当前状态、所有者和尝试次数，防止延迟响应覆盖较新状态。",
        text:"Unicode 字符边界",
        textDesc:"截断或高亮文本时保留表情符号与 GB9c 连字边界，并检查回退实现。",
        persist:"本地保存失败",
        persistDesc:"确认本地存储提交成功后，再显示成功提示或更新余额。",
        scope:"从下一次请求开始生效。检查文件和提供补丁建议仍需单独授权。",
        loading:"正在加载设置…",
        unavailable:"无法加载设置，请确认 Blindspot 已启用。",
        readonly:"此配置只读。",
        saving:"正在保存…",
        saved:"已保存",
        failed:"保存失败，请重新加载设置后重试。",
        retry:"重试"
      },
      "hi":{
        automatic:"स्वचालित सुझाव",
        intro:"हर DSH मॉडल में अनुरोध के अनुसार अधिकतम दो सुझाव जोड़ें।",
        language:"सुझावों की भाषा",
        auto:"DSH की भाषा",
        checks:"कार्यान्वयन की जाँच",
        checksNote:"यह केवल सुझाव और फ़ॉलबैक जाँच नियंत्रित करता है। स्वीकृत फ़ाइल जाँच अलग से चलती है।",
        pausedNote:"स्वचालित सुझाव बंद हैं। दोबारा चालू करने या स्वीकृत सत्र में ये विकल्प लागू होंगे।",
        missing:"अधूरे खोज परिणाम",
        missingDesc:"खोज परिणाम से स्थिति बदलने या हटाने पर खाली परिणाम और त्रुटि को अलग रखें।",
        atomic:"डेटाबेस लेनदेन",
        atomicDesc:"एक ही डेटाबेस में जुड़े लेखन एक लेनदेन में रखें और विफलता पर रोलबैक करें।",
        stale:"वर्कर के विलंबित जवाब",
        staleDesc:"स्थिति, स्वामी और प्रयास जाँचें ताकि देर से आए जवाब नया काम न बदलें।",
        text:"यूनिकोड अक्षर सीमाएँ",
        textDesc:"काटते या हाइलाइट करते समय इमोजी व GB9c सीमाएँ और Segmenter फ़ॉलबैक जाँचें।",
        persist:"स्थानीय संग्रहण की विफलता",
        persistDesc:"स्थानीय संग्रहण की पुष्टि के बाद ही सफलता दिखाएँ और शेष राशि बदलें।",
        scope:"बदलाव अगले अनुरोध से लागू होंगे। फ़ाइल जाँच और पैच सुझावों के लिए अलग अनुमति चाहिए।",
        loading:"सेटिंग लोड हो रही हैं…",
        unavailable:"सेटिंग उपलब्ध नहीं हैं। सुनिश्चित करें कि Blindspot चालू है।",
        readonly:"यह प्रोफ़ाइल केवल पढ़ने के लिए है।",
        saving:"सहेजा जा रहा है…",
        saved:"सहेजा गया",
        failed:"सहेज नहीं सके। सेटिंग फिर से लोड करें और दोबारा कोशिश करें।",
        retry:"फिर से कोशिश करें"
      },
      "es":{
        automatic:"Recordatorios automáticos",
        intro:"Añade hasta dos recordatorios por solicitud en cualquier modelo de DSH.",
        language:"Idioma de los recordatorios",
        auto:"Usar el idioma de DSH",
        checks:"Comprobaciones",
        checksNote:"Solo controla los recordatorios y el diagnóstico de respaldo. Las comprobaciones de archivos aprobadas siguen aparte.",
        pausedNote:"Los recordatorios automáticos están desactivados. Esta selección se aplicará al reactivarlos o en una sesión aprobada.",
        missing:"Consultas incompletas",
        missingDesc:"Distingue resultados vacíos de errores antes de cambiar o borrar estado.",
        atomic:"Transacciones de base de datos",
        atomicDesc:"Agrupa escrituras relacionadas de una base de datos en una transacción con reversión.",
        stale:"Respuestas tardías de procesos",
        staleDesc:"Comprueba estado, propietario e intento para que respuestas tardías no sobrescriban trabajo.",
        text:"Límites de texto Unicode",
        textDesc:"Conserva límites de emoji y GB9c al recortar y revisa el respaldo de Segmenter.",
        persist:"Fallos de guardado local",
        persistDesc:"Confirma el guardado local antes de mostrar éxito o actualizar saldos.",
        scope:"Los cambios se aplican en la siguiente solicitud. La verificación de archivos y las propuestas de parches requieren aprobación explícita.",
        loading:"Cargando ajustes…",
        unavailable:"No se pueden cargar los ajustes. Comprueba que Blindspot esté activado.",
        readonly:"Perfil de solo lectura.",
        saving:"Guardando…",
        saved:"Guardado",
        failed:"Error al guardar. Vuelve a cargar los ajustes e inténtalo de nuevo.",
        retry:"Reintentar"
      },
      "fr":{
        automatic:"Rappels automatiques",
        intro:"Ajoute jusqu’à deux rappels par demande, quel que soit le modèle DSH.",
        language:"Langue des rappels",
        auto:"Suivre DSH",
        checks:"Points à vérifier",
        checksNote:"Contrôle uniquement les rappels et le diagnostic de repli. Les vérifications de fichiers approuvées restent distinctes.",
        pausedNote:"Les rappels automatiques sont désactivés. Cette sélection s’appliquera à leur réactivation ou dans une session approuvée.",
        missing:"Résultats de recherche incomplets",
        missingDesc:"Distingue une absence normale d’une erreur avant de modifier ou supprimer un état.",
        atomic:"Transactions de base de données",
        atomicDesc:"Regroupe les écritures liées d’une même base dans une transaction avec annulation.",
        stale:"Réponses tardives des tâches",
        staleDesc:"Vérifie état, propriétaire et tentative pour éviter qu’une réponse tardive n’écrase le travail.",
        text:"Limites de texte Unicode",
        textDesc:"Préserve les limites d’emoji et GB9c au découpage et vérifie le repli de Segmenter.",
        persist:"Échecs de sauvegarde locale",
        persistDesc:"Confirme l’écriture locale avant d’afficher un succès ou de modifier un solde.",
        scope:"Les changements s’appliquent à la prochaine demande. La vérification des fichiers et les propositions de correctifs nécessitent une autorisation distincte.",
        loading:"Chargement des paramètres…",
        unavailable:"Paramètres indisponibles. Vérifiez que Blindspot est activé.",
        readonly:"Profil en lecture seule.",
        saving:"Enregistrement…",
        saved:"Enregistré",
        failed:"Échec de l’enregistrement. Rechargez les paramètres et réessayez.",
        retry:"Réessayer"
      }
    }
    const inkStrong='inherit'
    const inkMedium='color-mix(in srgb, currentColor 76%, transparent)'
    const inkMuted='color-mix(in srgb, currentColor 64%, transparent)'
    const inkDanger='color-mix(in srgb, #ef4444 68%, currentColor)'
    const surfaceBand='color-mix(in srgb, currentColor 3%, transparent)'
    const surfaceControl='color-mix(in srgb, currentColor 7%, transparent)'
    const column={maxWidth:720,boxSizing:'border-box',marginInline:'auto',paddingInline:'clamp(20px, 5%, 40px)'}
    const headerRow={display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:16,flexWrap:'wrap'}
    const switchRow={display:'flex',alignItems:'center',justifyContent:'space-between',gap:24}
    const measure={maxWidth:'min(72ch, 48ic)',textWrap:'pretty'}
    const copy={...measure,fontSize:13.5,lineHeight:1.6,color:inkMedium,margin:0}
    const actionButton={padding:'6px 12px',border:0,borderRadius:6,backgroundColor:surfaceControl,
      color:inkStrong,fontSize:13.5,fontWeight:500,lineHeight:1.4,cursor:'pointer',flexShrink:0}
    /** @param {{id:string,labelId:string,descId?:string,checked:boolean,readonly:boolean,busy:boolean,onToggle:()=>void}} props */
    function Switch({id,labelId,descId,checked,readonly,busy,onToggle}){
      return h('button',{id,type:'button',role:'switch','aria-checked':checked,
        'aria-labelledby':labelId,'aria-describedby':descId,
        disabled:readonly,'aria-disabled':busy||undefined,onClick:onToggle,
        style:{boxSizing:'border-box',padding:3,border:0,borderRadius:12,width:40,height:24,flexShrink:0,
          cursor:readonly||busy?'default':'pointer',opacity:readonly?0.45:busy?0.72:1,
          backgroundColor:checked?'#2563eb':'#737986',transition:'background-color 120ms'}},
        h('span',{style:{display:'block',height:18,width:18,borderRadius:'50%',backgroundColor:'#fff',
          transform:checked?'translateX(16px)':'none',transition:'transform 120ms'}}))
    }
    /** @param {{form:SettingsForm,t:Translator,retry:()=>void,onStatus:(s:string)=>void,status:string}} props */
    function Controls({form,t,retry,onStatus,status}){
      const snapshot=React.useSyncExternalStore(fn=>form.subscribe(fn),()=>form.getSnapshot(),()=>form.getSnapshot())
      const saving=React.useRef(false)
      const baseId=React.useId()
      React.useEffect(()=>{
        if(snapshot.status!=='ready')onStatus('')
      },[snapshot.status,onStatus])
      if(snapshot.status==='loading'){
        return h('div',{style:column},h('p',{style:copy},t('loading')))
      }
      if(snapshot.status!=='ready'){
        return h('div',{style:column},h(Unavailable,{t,retry}))
      }
      const {autoHints=true,language='auto',rules:selected=rules}=snapshot.value??{}
      const readonly=!snapshot.writable
      const busy=status==='saving'
      /** @param {string} key @param {string|string[]|boolean} value */
      async function save(key,value){
        if(readonly||saving.current)return
        saving.current=true
        onStatus('saving')
        try{
          const ok=await form.mutate([{op:'set',path:[key],value}],snapshot.revision)
          onStatus(ok?'saved':'failed')
        }catch{onStatus('failed')}
        finally{saving.current=false}
      }
      const autoId=baseId+'-auto'
      const autoLabel=baseId+'-auto-l'
      const autoIntro=baseId+'-auto-i'
      const autoScope=baseId+'-auto-s'
      const langId=baseId+'-lang'
      return h(React.Fragment,null,
        h('div',{style:column},
          readonly?h('p',{role:'status',style:{...copy,color:inkStrong,fontWeight:500,marginBottom:20}},
            t('readonly')):null,
          status==='failed'?h('div',{role:'alert',style:{display:'flex',alignItems:'center',flexWrap:'wrap',
            gap:'8px 14px',marginBottom:20}},
            h('span',{style:{...measure,fontSize:13.5,lineHeight:1.6,color:inkDanger,fontWeight:500}},t('failed')),
            h('button',{type:'button',style:actionButton,onClick:retry},t('retry'))):null,
          h('div',null,
            h('div',{style:{...switchRow,alignItems:'flex-start'}},
              h('div',{style:{minWidth:0,flex:'1 1 auto'}},
                h('label',{htmlFor:autoId,id:autoLabel,style:{display:'inline-block',fontSize:15,fontWeight:600,
                  lineHeight:1.5,color:inkStrong,cursor:readonly||busy?'default':'pointer'}},t('automatic')),
                h('p',{id:autoIntro,style:{...copy,marginTop:4}},t('intro')),
                h('p',{id:autoScope,style:{...copy,marginTop:6,color:inkStrong,fontWeight:500}},t('scope'))),
              h('div',{style:{paddingTop:2,flexShrink:0}},
                h(Switch,{id:autoId,labelId:autoLabel,descId:autoIntro+' '+autoScope,
                  checked:autoHints,readonly,busy,onToggle:()=>save('autoHints',!autoHints)}))),
            h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,
              flexWrap:'wrap',rowGap:8,marginTop:24}},
              h('label',{htmlFor:langId,style:{fontSize:15,fontWeight:600,lineHeight:1.5,
                color:inkStrong,cursor:readonly?'default':'pointer'}},t('language')),
              h('select',{id:langId,value:language,disabled:readonly,'aria-disabled':busy||undefined,
                style:{maxWidth:'100%',minHeight:36,padding:'6px 10px 6px 12px',border:0,borderRadius:6,
                  boxShadow:'none',backgroundColor:surfaceControl,color:inkStrong,
                  fontSize:13.5,fontWeight:500,lineHeight:1.4,
                  cursor:readonly||busy?'default':'pointer',opacity:readonly?0.5:busy?0.72:1},
                onChange:/** @param {import('react').ChangeEvent<HTMLSelectElement>} e */ e=>{
                  if(!readonly&&!saving.current)save('language',e.target.value)
                }},
                h('option',{value:'auto',style:{backgroundColor:'Canvas',color:'CanvasText'}},t('auto')),
                Object.entries(languages).map(([id,label])=>
                  h('option',{key:id,value:id,style:{backgroundColor:'Canvas',color:'CanvasText'}},label)))))),
        h('section',{style:{marginTop:36,paddingBlock:'28px 36px',backgroundColor:surfaceBand}},
          h('div',{style:column},
            h('h3',{style:{margin:0,fontSize:14,fontWeight:700,lineHeight:1.5,color:inkStrong}},t('checks')),
            h('p',{style:{...copy,marginTop:4,color:inkMuted}},t('checksNote')),
            !autoHints?h('p',{style:{...copy,marginTop:8,color:inkMedium,fontWeight:500}},t('pausedNote')):null,
            h('div',{style:{marginTop:20}},
              rules.map((id,index)=>{
                const switchId=baseId+'-'+id
                const labelId=baseId+'-'+id+'-l'
                const descId=baseId+'-'+id+'-d'
                const checked=selected.includes(id)
                return h('div',{key:id,style:{...switchRow,alignItems:'flex-start',
                  marginTop:index===0?0:20}},
                  h('div',{style:{minWidth:0,flex:'1 1 auto'}},
                    h('label',{htmlFor:switchId,style:{display:'inline-flex',alignItems:'baseline',
                      flexWrap:'wrap',gap:'2px 10px',cursor:readonly||busy?'default':'pointer'}},
                      h('span',{id:labelId,style:{fontSize:14.5,fontWeight:600,lineHeight:1.5,
                        color:autoHints?inkStrong:inkMedium}},t(id)),
                      h('span',{style:{fontSize:12.5,fontWeight:400,lineHeight:1.4,color:inkMuted,
                        fontFamily:'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'}},id)),
                    h('p',{id:descId,style:{...copy,marginTop:3,
                      color:autoHints?inkMedium:inkMuted}},t(id+'Desc'))),
                  h('div',{style:{paddingTop:2,flexShrink:0}},
                    h(Switch,{id:switchId,labelId,descId,checked,readonly,busy,
                      onToggle:()=>save('rules',rules.filter(k=>k===id?!checked:selected.includes(k)))})))
              })))))
    }
    /** @param {{t:Translator,retry:()=>void}} props */
    function Unavailable({t,retry}){
      return h('div',{role:'alert'},
        h('p',{style:{...copy,color:inkDanger,fontWeight:500,marginBottom:12}},t('unavailable')),
        h('button',{type:'button',style:actionButton,onClick:retry},t('retry')))
    }
    return {
      inject:['slots','locale','configForms','connection'],
      apply(ctx){
        ctx.effect(()=>ctx.locale.register(ns,{...dictionaries,zh:dictionaries['zh-Hans']}))
        const known=new Set(ctx.locale.getLocale().locales.map(l=>l.id.toLowerCase()))
        for(const [id,label] of Object.entries(languages)){
          if(!known.has(id.toLowerCase()))ctx.locale.addLanguage?.({id,label,fallback:'en'})
        }
        /** @param {{t:Translator}} props */
        function Page({t=ctx.locale.bind(ns)}){
          const [attempt,retry]=React.useReducer(n=>n+1,0)
          const [form,setForm]=React.useState(/** @returns {SettingsForm|null|undefined} */ ()=>undefined)
          const [status,setStatus]=React.useState('')
          React.useEffect(()=>{
            const abort=new AbortController()
            setForm(undefined)
            setStatus('')
            async function connect(){
              const result=await ctx.connection.rpc.call('/api','pluginInventory/list',{args:{}},
                AbortSignal.any([abort.signal,AbortSignal.timeout(10000)]))
              if(abort.signal.aborted)return
              const entries=result.value?.entries?.filter(e=>e.moduleName===ns&&e.enabled&&e.fiberPhase==='active')
              if(!result.ok||entries?.length!==1)return setForm(null)
              setForm(ctx.configForms.get(entries[0].entryId.replace(/^include:/,'')))
            }
            connect().catch(()=>{if(!abort.signal.aborted)setForm(null)})
            return ()=>abort.abort()
          },[attempt])
          const liveText=status==='saving'||status==='saved'?t(status):''
          return h('section',{style:{overflowY:'auto',height:'100%',paddingBlockStart:28,
            boxSizing:'border-box',fontSize:15,lineHeight:1.6,wordBreak:'keep-all',overflowWrap:'anywhere'}},
            h('div',{style:{...column,marginBottom:22}},
              h('div',{style:headerRow},
                h('h2',{style:{margin:0,fontSize:19,fontWeight:700,lineHeight:1.35,color:inkStrong}},'Blindspot'),
                h('span',{role:'status','aria-live':'polite',style:{fontSize:13,fontWeight:500,
                  lineHeight:1.4,color:inkMuted,minHeight:18}},liveText))),
            form?h(Controls,{form,t,retry,status,onStatus:setStatus}):h('div',{style:column},
              form===undefined?h('p',{style:copy},t('loading')):h(Unavailable,{t,retry})))
        }
        ctx.effect(()=>ctx.slots.inject('settings.section',()=>ctx.slots.register({
          name:'settings.section',id:ns,order:93,label:()=>'Blindspot',locale:ns,inject:()=>({})
        },Page)))
      }
    }
  }
})
