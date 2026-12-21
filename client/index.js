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
        missing:"Incomplete lookups",
        atomic:"Database transactions",
        stale:"Late worker responses",
        text:"Unicode text boundaries",
        persist:"Local save failures",
        scope:"These settings apply to the next request. Checking files and proposing patches still require explicit approval.",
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
        intro:"모든 DSH 모델에서 요청에 맞는 지침을 최대 두 개까지 추가합니다.",
        language:"지침 언어",
        auto:"DSH 설정 따르기",
        checks:"구현 시 확인할 사항",
        missing:"불완전한 조회 결과",
        atomic:"데이터베이스 트랜잭션",
        stale:"워커의 지연 응답",
        text:"유니코드 문자열 경계",
        persist:"로컬 저장 실패",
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
        missing:"查询结果不完整",
        atomic:"数据库事务",
        stale:"工作线程的延迟响应",
        text:"Unicode 字符边界",
        persist:"本地保存失败",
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
        missing:"अधूरे खोज परिणाम",
        atomic:"डेटाबेस लेनदेन",
        stale:"वर्कर के विलंबित जवाब",
        text:"यूनिकोड अक्षर सीमाएँ",
        persist:"स्थानीय संग्रहण की विफलता",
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
        missing:"Consultas incompletas",
        atomic:"Transacciones de base de datos",
        stale:"Respuestas tardías de procesos",
        text:"Límites de texto Unicode",
        persist:"Fallos de guardado local",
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
        missing:"Résultats de recherche incomplets",
        atomic:"Transactions de base de données",
        stale:"Réponses tardives des tâches",
        text:"Limites de texte Unicode",
        persist:"Échecs de sauvegarde locale",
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
    const row={display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,padding:'14px 0'}
    const panel={padding:'0 18px',border:'1px solid color-mix(in srgb, currentColor 16%, transparent)',borderRadius:14}
    const muted={fontSize:13,lineHeight:1.6,opacity:0.75,margin:'5px 0'}
    /** @param {{form:SettingsForm,t:Translator,retry:()=>void}} props */
    function Controls({form,t,retry}){
      const snapshot=React.useSyncExternalStore(fn=>form.subscribe(fn),()=>form.getSnapshot(),()=>form.getSnapshot())
      const [status,setStatus]=React.useState('')
      const saving=React.useRef(false)
      if(snapshot.status==='loading')return h('p',null,t('loading'))
      if(snapshot.status!=='ready')return h(Unavailable,{t,retry})
      const {autoHints=true,language='auto',rules:selected=rules}=snapshot.value??{}
      const disabled=!snapshot.writable||status==='saving'
      /** @param {string} key @param {string|string[]|boolean} value */
      async function save(key,value){
        if(disabled||saving.current)return
        saving.current=true
        setStatus('saving')
        try{
          const ok=await form.mutate([{op:'set',path:[key],value}],snapshot.revision)
          setStatus(ok?'saved':'failed')
        }catch{setStatus('failed')}
        finally{saving.current=false}
      }
      /** @param {string} key @param {boolean} checked @param {()=>void} toggle */
      function setting(key,checked,toggle){
        return h('div',{key,style:row},
          h('div',null,h('span',{style:{fontWeight:500}},t(key)),
            key==='automatic'?h('p',{style:muted},t('intro')):null),
          h('button',{type:'button',role:'switch','aria-checked':checked,'aria-label':t(key),
            disabled,onClick:toggle,style:{padding:3,border:0,borderRadius:20,width:40,height:23,flexShrink:0,
              cursor:disabled?'default':'pointer',opacity:disabled?0.55:1,
              background:checked?'#2563eb':'#737986'}},
            h('span',{style:{display:'block',height:17,width:17,borderRadius:'50%',background:'#fff',
              transform:checked?'translateX(17px)':'none',transition:'transform 120ms'}})))
      }
      return h(React.Fragment,null,
        h('div',{style:panel},
          setting('automatic',autoHints,()=>save('autoHints',!autoHints)),
          h('label',{style:row},t('language'),
            h('select',{value:language,disabled,style:{padding:'5px 8px',borderRadius:7},
              onChange:/** @param {import('react').ChangeEvent<HTMLSelectElement>} e */ e=>save('language',e.target.value)},
              h('option',{value:'auto'},t('auto')),
              Object.entries(languages).map(([id,label])=>h('option',{key:id,value:id},label))))),
        h('h3',{style:{margin:'24px 0 12px',fontSize:15}},t('checks')),
        h('div',{style:panel},rules.map(id=>setting(id,selected.includes(id),
          ()=>save('rules',rules.filter(k=>k===id?!selected.includes(k):selected.includes(k)))))),
        h('p',{style:muted},t('scope')),
        h('div',{role:status==='failed'?'alert':'status',style:{fontSize:13,marginTop:10}},
          !snapshot.writable?t('readonly'):status?t(status):'',
          status==='failed'?h('button',{type:'button',onClick:retry},t('retry')):null))
    }
    /** @param {{t:Translator,retry:()=>void}} props */
    function Unavailable({t,retry}){
      return h('div',{role:'alert'},h('p',null,t('unavailable')),h('button',{type:'button',onClick:retry},t('retry')))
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
          React.useEffect(()=>{
            const abort=new AbortController()
            setForm(undefined)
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
          return h('section',{style:{overflowY:'auto',height:'100%',padding:'20px 24px',boxSizing:'border-box'}},
            h('div',{style:{maxWidth:680,margin:'0 auto'}},
              h('h2',{style:{margin:'0 0 18px',fontSize:21}},'Blindspot'),
              form===undefined?h('p',null,t('loading')):form?h(Controls,{form,t,retry}):h(Unavailable,{t,retry})))
        }
        ctx.effect(()=>ctx.slots.inject('settings.section',()=>ctx.slots.register({
          name:'settings.section',id:ns,order:93,label:()=>'Blindspot',locale:ns,inject:()=>({})
        },Page)))
      }
    }
  }
})
