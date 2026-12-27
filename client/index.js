window.__ModuleLoader__.load({
  id:'dsh-blindspot',
  factory(require){
    const React=require('react')
    const h=React.createElement
    const ns='dsh-blindspot'
    const languages={en:'English',ko:'한국어','zh-Hans':'简体中文',hi:'हिन्दी',es:'Español',fr:'Français'}
    // generated catalog
    const rules=["missing","atomic","stale","text","persist"]
    const dictionaries={
      "en":{"automatic":"Automatic reminders","intro":"Any DSH model can receive up to two reminders per request.","language":"Reminder language","auto":"Follow DSH","checks":"Rules","checksNote":"Turning off a rule also stops its diagnostics. Approved file checks still run.","pausedNote":"Automatic reminders are off. Choices below apply when turned back on or used in an approved session.","scope":"Changes apply on the next request. File checks and patch previews need approval.","edit":"Approved edit","extendedChecks":"Extended diagnostics","extendedNote":"Check single edits and three-file saves. No automatic changes.","persistPassed":"Reference model passed","persistFailed":"Reference model failed","persistUnknown":"Unsupported save flow","persistAction":"Check balance and success notices after refusal, exceptions and repeat attempts.","refused":"Refusal","exception":"Exception","retrySave":"Retry","duplicate":"Duplicate","afterCommit":"Retry after commit","panelScope":"Replies and approved JS changes only. File checks and patch previews need approval.","loading":"Loading settings…","unavailable":"Settings are unavailable. Check that Blindspot is enabled.","readonly":"This profile is read-only.","saving":"Saving…","saved":"Saved","failed":"Your changes were not saved. Reload the latest settings before trying again.","retry":"Reload settings","check":"Check","basis":"Evidence","next":"Next step","reply":"Reply","write":"Approved write","location":"Block · line · column","action":"Test joined emoji and Indic conjuncts without Intl.Segmenter.","unguarded":"No fallback guard found","guarded":"Guard present, fallback unverified","local-binding":"Local Intl binding","external-shim":"Possible external shim","initialization":"Possible initialization","indirect":"Indirect reference","parse-error":"Cannot parse code","unsupported-syntax":"Unsupported syntax","input-limit":"Input too long","incomplete-block":"Incomplete block","analysis-error":"Analysis failed","more":"Additional findings","missing":"Incomplete lookups","missingDesc":"Distinguish empty results from errors before changing data.","atomic":"Database transactions","atomicDesc":"Commit related database writes together or roll them all back.","stale":"Late worker responses","staleDesc":"Check state, owner and attempt before accepting a late reply.","text":"Unicode text boundaries","textDesc":"Keep emoji and Indic clusters intact without Intl.Segmenter.","persist":"Local save failures","persistDesc":"Confirm the save before showing success or updating a balance."},
      "ko":{"automatic":"자동 지침","intro":"모든 DSH 모델에 요청당 최대 두 개의 지침을 추가합니다.","language":"지침 언어","auto":"DSH 설정 따르기","checks":"검사 규칙","checksNote":"규칙을 끄면 관련 지침과 진단이 중단됩니다. 승인한 파일 검증은 계속됩니다.","pausedNote":"자동 지침이 꺼져 있습니다. 아래 선택은 다시 켜거나 승인한 세션에서 지침을 쓸 때 적용됩니다.","scope":"다음 요청부터 적용됩니다. 파일 검증과 패치 미리보기는 별도 승인이 필요합니다.","edit":"승인된 편집","extendedChecks":"확장 진단","extendedNote":"단일 편집과 세 파일의 저장 흐름을 검사합니다. 자동 수정은 하지 않습니다.","persistPassed":"참조 모형 통과","persistFailed":"참조 모형 실패","persistUnknown":"지원하지 않는 저장 구조","persistAction":"저장 거부·예외·재시도 후 잔액과 성공 알림을 확인하세요.","refused":"저장 거부","exception":"저장 예외","retrySave":"재시도","duplicate":"중복 반영","afterCommit":"저장 완료 후 재시도","panelScope":"답변과 승인된 JS 변경만 검사합니다. 파일 검증과 패치 미리보기는 별도 승인이 필요합니다.","loading":"설정 불러오는 중…","unavailable":"설정을 불러올 수 없습니다. Blindspot이 활성화되어 있는지 확인하세요.","readonly":"읽기 전용 프로필입니다.","saving":"저장 중…","saved":"저장됨","failed":"저장하지 못했습니다. 최신 설정을 다시 불러온 뒤 변경 사항을 확인하고 재시도하세요.","retry":"설정 다시 불러오기","check":"확인 사항","basis":"근거","next":"다음 조치","reply":"답변","write":"승인된 쓰기","location":"블록 · 행 · 열","action":"Intl.Segmenter 없이 복합 이모지와 인도계 결합 문자를 테스트하세요.","unguarded":"대체 처리 분기를 찾지 못했습니다","guarded":"분기 존재, 대체 동작 미확인","local-binding":"지역 Intl 변수","external-shim":"외부 폴리필 가능성","initialization":"초기화 가능성","indirect":"간접 참조","parse-error":"코드 파싱 실패","unsupported-syntax":"미지원 문법","input-limit":"입력 길이 초과","incomplete-block":"미완성 코드 블록","analysis-error":"분석 실패","more":"추가 진단","missing":"불완전한 조회 결과","missingDesc":"데이터를 바꾸기 전에 조회 결과가 비었는지, 조회가 실패했는지 구분합니다.","atomic":"데이터베이스 트랜잭션","atomicDesc":"관련 쓰기를 한 트랜잭션으로 묶고 실패하면 모두 되돌립니다.","stale":"워커의 지연 응답","staleDesc":"늦게 온 응답은 작업 상태와 담당자, 시도 번호를 대조합니다.","text":"유니코드 문자열 경계","textDesc":"Intl.Segmenter가 없어도 이모지와 결합 문자가 잘리지 않게 합니다.","persist":"로컬 저장 실패","persistDesc":"저장이 확정된 뒤에만 성공을 알리거나 잔액을 갱신합니다."},
      "zh-Hans":{"automatic":"自动提示","intro":"每次请求最多添加两条提示，适用于所有 DSH 模型。","language":"提示语言","auto":"跟随 DSH","checks":"检查规则","checksNote":"关闭规则会同时停止相关提示和诊断。已批准的文件验证仍会继续。","pausedNote":"自动提示已关闭。以下选择将在重新开启或获批会话中使用提示时生效。","scope":"更改从下次请求生效。文件验证和补丁预览需另行批准。","edit":"已批准的编辑","extendedChecks":"扩展诊断","extendedNote":"检查单次编辑和三个文件的保存流程，不自动修改。","persistPassed":"参考模型通过","persistFailed":"参考模型失败","persistUnknown":"不支持的保存结构","persistAction":"检查拒绝、异常和重试后的余额与成功提示。","refused":"拒绝保存","exception":"保存异常","retrySave":"重试","duplicate":"重复提交","afterCommit":"提交后重试","panelScope":"仅检查回复和已批准的 JS 更改。文件验证和补丁预览需另行批准。","loading":"正在加载设置…","unavailable":"无法加载设置，请确认 Blindspot 已启用。","readonly":"此配置只读。","saving":"正在保存…","saved":"已保存","failed":"未保存更改。请重新加载最新设置后重试。","retry":"重新加载设置","check":"检查项","basis":"依据","next":"下一步","reply":"回复","write":"已批准的写入","location":"代码块 · 行 · 列","action":"请在没有 Intl.Segmenter 时测试组合表情和印度文字连字。","unguarded":"未发现回退分支","guarded":"有条件分支，回退行为未验证","local-binding":"局部 Intl 绑定","external-shim":"可能有外部补丁","initialization":"可能已初始化","indirect":"间接引用","parse-error":"无法解析代码","unsupported-syntax":"不支持的语法","input-limit":"输入过长","incomplete-block":"代码块不完整","analysis-error":"分析失败","more":"其他诊断","missing":"查询结果不完整","missingDesc":"修改数据前区分空结果和查询失败。","atomic":"数据库事务","atomicDesc":"相关写入使用同一事务，失败时全部回滚。","stale":"工作线程的延迟响应","staleDesc":"接收延迟响应前核对状态、负责人及尝试次数。","text":"Unicode 字符边界","textDesc":"缺少 Intl.Segmenter 时也要保留完整的表情和组合字符。","persist":"本地保存失败","persistDesc":"确认保存后再提示成功或更新余额。"},
      "hi":{"automatic":"स्वचालित सुझाव","intro":"हर DSH मॉडल में प्रति अनुरोध दो तक निर्देश जोड़ें।","language":"सुझावों की भाषा","auto":"DSH की भाषा","checks":"जाँच के नियम","checksNote":"नियम बंद करने पर उसके निर्देश और निदान रुकते हैं। स्वीकृत फ़ाइल जाँच जारी रहती है।","pausedNote":"स्वचालित सुझाव बंद हैं। दोबारा चालू करने या स्वीकृत सत्र में ये विकल्प लागू होंगे।","scope":"बदलाव अगले अनुरोध से लागू होंगे। फ़ाइल जाँच और पैच पूर्वावलोकन के लिए अलग अनुमति चाहिए।","edit":"स्वीकृत संपादन","extendedChecks":"विस्तृत जाँच","extendedNote":"एक संपादन और तीन फ़ाइलों में बचत की जाँच करें। कोई स्वतः बदलाव नहीं।","persistPassed":"संदर्भ मॉडल सफल","persistFailed":"संदर्भ मॉडल विफल","persistUnknown":"असमर्थित सहेजने का क्रम","persistAction":"अस्वीकृति, त्रुटि और पुनः प्रयास के बाद शेष राशि और सफलता संदेश जाँचें।","refused":"अस्वीकृति","exception":"अपवाद","retrySave":"पुनः प्रयास","duplicate":"दोहराव","afterCommit":"सहेजने के बाद पुनः प्रयास","panelScope":"केवल उत्तर और स्वीकृत JS बदलाव। फ़ाइल जाँच और पैच पूर्वावलोकन के लिए अनुमति चाहिए।","loading":"सेटिंग लोड हो रही हैं…","unavailable":"सेटिंग उपलब्ध नहीं हैं। सुनिश्चित करें कि Blindspot चालू है।","readonly":"यह प्रोफ़ाइल केवल पढ़ने के लिए है।","saving":"सहेजा जा रहा है…","saved":"सहेजा गया","failed":"बदलाव सहेजे नहीं गए। नवीनतम सेटिंग फिर लोड करके पुनः प्रयास करें।","retry":"सेटिंग फिर लोड करें","check":"जाँच","basis":"आधार","next":"अगला कदम","reply":"उत्तर","write":"स्वीकृत लेखन","location":"ब्लॉक · पंक्ति · स्तंभ","action":"Intl.Segmenter के बिना संयुक्त इमोजी और संयुक्ताक्षर जाँचें।","unguarded":"वैकल्पिक शाखा नहीं मिली","guarded":"शर्त मिली, विकल्प की पुष्टि नहीं","local-binding":"स्थानीय Intl बाइंडिंग","external-shim":"संभावित बाहरी पॉलीफ़िल","initialization":"संभावित आरंभीकरण","indirect":"अप्रत्यक्ष संदर्भ","parse-error":"कोड पार्स नहीं हुआ","unsupported-syntax":"असमर्थित सिंटैक्स","input-limit":"इनपुट बहुत लंबा","incomplete-block":"अधूरा ब्लॉक","analysis-error":"विश्लेषण विफल","more":"अन्य परिणाम","missing":"अधूरे खोज परिणाम","missingDesc":"डेटा बदलने से पहले खाली नतीजे और त्रुटि में अंतर करें।","atomic":"डेटाबेस लेनदेन","atomicDesc":"संबंधित बदलाव एक लेनदेन में करें और विफलता पर सभी वापस लें।","stale":"वर्कर के विलंबित जवाब","staleDesc":"देर से आए उत्तर की स्थिति, स्वामी और प्रयास संख्या जाँचें।","text":"यूनिकोड अक्षर सीमाएँ","textDesc":"Intl.Segmenter के बिना भी इमोजी और संयुक्ताक्षर पूरे रखें।","persist":"स्थानीय संग्रहण की विफलता","persistDesc":"सहेजने की पुष्टि के बाद ही सफलता दिखाएँ या शेष राशि बदलें।"},
      "es":{"automatic":"Recordatorios automáticos","intro":"Hasta dos avisos por solicitud en cualquier modelo de DSH.","language":"Idioma de los recordatorios","auto":"Usar el idioma de DSH","checks":"Reglas","checksNote":"Al desactivar una regla se detienen sus avisos y diagnósticos. Las verificaciones autorizadas continúan.","pausedNote":"Los recordatorios automáticos están desactivados. Esta selección se aplicará al reactivarlos o en una sesión aprobada.","scope":"Se aplica a partir de la próxima solicitud. Verificar archivos y previsualizar parches requiere autorización.","edit":"Edición autorizada","extendedChecks":"Diagnóstico ampliado","extendedNote":"Revisa ediciones y guardados de tres archivos sin cambios automáticos.","persistPassed":"Modelo de referencia correcto","persistFailed":"Fallo del modelo de referencia","persistUnknown":"Flujo no compatible","persistAction":"Comprueba saldo y avisos tras rechazos, excepciones y reintentos.","refused":"Rechazo","exception":"Excepción","retrySave":"Reintento","duplicate":"Duplicación","afterCommit":"Reintento tras confirmar","panelScope":"Solo respuestas y cambios JS autorizados. Verificar archivos y previsualizar parches requiere autorización.","loading":"Cargando ajustes…","unavailable":"No se pueden cargar los ajustes. Comprueba que Blindspot esté activado.","readonly":"Perfil de solo lectura.","saving":"Guardando…","saved":"Guardado","failed":"No se guardaron los cambios. Recarga la configuración actual antes de volver a intentarlo.","retry":"Recargar ajustes","check":"Revisión","basis":"Evidencia","next":"Siguiente paso","reply":"Respuesta","write":"Escritura autorizada","location":"Bloque · línea · columna","action":"Prueba los emojis compuestos y las ligaduras índicas sin Intl.Segmenter.","unguarded":"No se encontró una alternativa condicional","guarded":"Condición presente, alternativa sin verificar","local-binding":"Intl local","external-shim":"Posible polyfill externo","initialization":"Posible inicialización","indirect":"Referencia indirecta","parse-error":"Error de análisis sintáctico","unsupported-syntax":"Sintaxis no compatible","input-limit":"Entrada demasiado larga","incomplete-block":"Bloque incompleto","analysis-error":"Análisis fallido","more":"Otros resultados","missing":"Consultas incompletas","missingDesc":"Distingue una consulta vacía de un error antes de modificar datos.","atomic":"Transacciones de base de datos","atomicDesc":"Agrupa las escrituras relacionadas y reviértelas juntas si fallan.","stale":"Respuestas tardías de procesos","staleDesc":"Comprueba estado, responsable e intento antes de aceptar la respuesta.","text":"Límites de texto Unicode","textDesc":"Conserva emojis y caracteres compuestos sin Intl.Segmenter.","persist":"Fallos de guardado local","persistDesc":"Confirma el guardado antes de indicar éxito o cambiar el saldo."},
      "fr":{"automatic":"Rappels automatiques","intro":"Deux rappels maximum par demande, pour tous les modèles DSH.","language":"Langue des rappels","auto":"Suivre DSH","checks":"Règles","checksNote":"Désactiver une règle coupe ses rappels et diagnostics. Les vérifications autorisées continuent.","pausedNote":"Les rappels automatiques sont désactivés. Cette sélection s’appliquera à leur réactivation ou dans une session approuvée.","scope":"Dès la prochaine demande. Vérifier les fichiers et prévisualiser les correctifs exige une autorisation.","edit":"Modification autorisée","extendedChecks":"Diagnostic étendu","extendedNote":"Vérifiez les modifications et les sauvegardes sur trois fichiers sans correction automatique.","persistPassed":"Modèle de référence validé","persistFailed":"Échec du modèle de référence","persistUnknown":"Sauvegarde non prise en charge","persistAction":"Vérifiez le solde et les notifications après refus, exception et nouvelle tentative.","refused":"Refus","exception":"Exception","retrySave":"Nouvel essai","duplicate":"Doublon","afterCommit":"Nouvel essai après validation","panelScope":"Réponses et modifications JS autorisées uniquement. Vérification et aperçu des correctifs sur autorisation.","loading":"Chargement des paramètres…","unavailable":"Paramètres indisponibles. Vérifiez que Blindspot est activé.","readonly":"Profil en lecture seule.","saving":"Enregistrement…","saved":"Enregistré","failed":"Les modifications ne sont pas enregistrées. Rechargez les derniers réglages et réessayez.","retry":"Recharger les réglages","check":"À vérifier","basis":"Indices","next":"Étape suivante","reply":"Réponse","write":"Écriture autorisée","location":"Bloc · ligne · colonne","action":"Testez les émojis composés et les ligatures indiennes sans Intl.Segmenter.","unguarded":"Aucune condition de repli détectée","guarded":"Condition présente, repli non vérifié","local-binding":"Liaison Intl locale","external-shim":"Polyfill externe possible","initialization":"Initialisation possible","indirect":"Référence indirecte","parse-error":"Erreur de syntaxe","unsupported-syntax":"Syntaxe non prise en charge","input-limit":"Entrée trop longue","incomplete-block":"Bloc incomplet","analysis-error":"Échec de l’analyse","more":"Autres résultats","missing":"Résultats de recherche incomplets","missingDesc":"Distinguez un résultat vide d’une erreur avant de modifier les données.","atomic":"Transactions de base de données","atomicDesc":"Groupez les écritures liées et annulez-les ensemble en cas d’échec.","stale":"Réponses tardives des tâches","staleDesc":"Vérifiez l’état, le responsable et la tentative avant d’accepter la réponse.","text":"Limites de texte Unicode","textDesc":"Préservez les émojis et les caractères liés sans Intl.Segmenter.","persist":"Échecs de sauvegarde locale","persistDesc":"Confirmez la sauvegarde avant d’annoncer le succès ou de changer le solde."}
    }
    // end catalog
    const inkStrong='inherit'
    const inkMedium='color-mix(in srgb, currentColor 78%, transparent)'
    const inkMuted='color-mix(in srgb, currentColor 70%, transparent)'
    const inkDanger='color-mix(in srgb, #de3939 60%, currentColor)'
    const mono={fontFamily:'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',fontSize:12,
      fontVariantNumeric:'tabular-nums',color:inkMuted,margin:0,lineHeight:1.55}
    const option={backgroundColor:'Canvas',color:'CanvasText'}
    const surfaceControl='color-mix(in srgb, currentColor 7%, transparent)'
    const column={maxWidth:720,boxSizing:'border-box',marginInline:'auto',paddingInline:'clamp(16px, 4.5%, 36px)'}
    const headerRow={display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:16,flexWrap:'wrap'}
    const switchRow={display:'flex',alignItems:'center',justifyContent:'space-between',gap:16}
    const measure={maxWidth:'min(72ch, 48ic)',textWrap:'pretty'}
    const copy={...measure,fontSize:13.5,lineHeight:1.52,color:inkMedium,margin:0}
    const actionButton={padding:'6px 12px',border:0,borderRadius:6,backgroundColor:surfaceControl,
      color:inkStrong,fontSize:13.5,fontWeight:500,lineHeight:1.4,cursor:'pointer',flexShrink:0}
    /** @param {{id:string,labelId:string,descId?:string,checked:boolean,readonly:boolean,busy:boolean,onToggle:()=>void}} props */
    function Switch({id,labelId,descId,checked,readonly,busy,onToggle}){
      return h('button',{id,type:'button',role:'switch','aria-checked':checked,
        'aria-labelledby':labelId,'aria-describedby':descId,
        disabled:readonly,'aria-disabled':busy||undefined,onClick:onToggle,
        style:{boxSizing:'border-box',padding:3,border:0,borderRadius:12,width:38,height:24,display:'flex',alignItems:'center',justifyContent:'flex-start',flexShrink:0,
          cursor:readonly||busy?'default':'pointer',opacity:readonly?0.45:busy?0.72:1,
          backgroundColor:checked?'#3169dc':'#777f8d',transition:'background-color 120ms'}},
        h('span',{style:{display:'block',height:18,width:18,borderRadius:'50%',backgroundColor:'#fff',
          transform:checked?'translateX(14px)':'none',transition:'transform 120ms'}}))
    }
    /** @param {{form:SettingsForm,t:Translator,retry:()=>void,onStatus:(s:string)=>void,status:string}} props */
    function Controls({form,t,retry,onStatus,status}){
      const snapshot=React.useSyncExternalStore(fn=>form.subscribe(fn),()=>form.getSnapshot(),()=>form.getSnapshot())
      const saving=React.useRef(false)
      const alert=React.useRef(/** @type {HTMLDivElement|null} */ (null))
      React.useEffect(()=>{
        if(status==='failed')alert.current?.scrollIntoView({block:'nearest'})
      },[status])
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
      const {extendedChecks=true,autoHints=true,language='auto',rules:selected=rules}=snapshot.value??{}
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
      const langId=baseId+'-language'
      const pointer=readonly||busy?'default':'pointer'
      /** @param {string} key @param {string} note @param {boolean} checked @param {()=>void} change @param {boolean} rule */
      function setting(key,note,checked,change,rule=false){
        const id=baseId+'-'+key
        const labelId=id+'-title',descId=id+'-description'
        return h('div',{key,style:{...switchRow,paddingBlock:rule?7:6}},
          h('label',{htmlFor:id,style:{flex:'1 1 auto',minWidth:0,cursor:pointer}},
            h('span',{style:{display:'flex',alignItems:'baseline',flexWrap:'wrap',gap:'0 9px'}},
              h('span',{id:labelId,style:{fontWeight:600,fontSize:rule?14:15,lineHeight:1.5}},t(key)),
              rule?h('span',{style:mono},key):null),
            h('span',{id:descId,style:{...copy,display:'block',marginTop:1}},t(note))),
          h(Switch,{id,labelId,descId,checked,readonly,busy,onToggle:change}))
      }
      return h('div',{style:column},
        readonly?h('p',{role:'status',style:{...copy,color:inkStrong,fontWeight:600,marginBottom:10}},t('readonly')):null,
        status==='failed'?h('div',{ref:alert,role:'alert',style:{display:'flex',alignItems:'center',flexWrap:'wrap',
          gap:'6px 12px',marginBottom:14}},
          h('span',{style:{...copy,flex:'1 1 200px',color:inkDanger,fontWeight:600}},t('failed')),
          h('button',{type:'button',style:actionButton,onClick:retry},t('retry'))):null,
        setting('automatic','intro',autoHints,()=>save('autoHints',!autoHints)),
        !autoHints?h('p',{style:{...copy,fontWeight:500,marginBlock:5,color:inkStrong}},t('pausedNote')):null,
        h('div',{style:{...switchRow,flexWrap:'wrap',rowGap:4,paddingBlock:8}},
          h('label',{htmlFor:langId,style:{fontSize:14,fontWeight:500}},t('language')),
          h('select',{id:langId,value:language,disabled:readonly||busy,
            style:{maxWidth:'100%',minHeight:32,padding:'4px 9px',border:0,borderRadius:7,boxShadow:'none',
              backgroundColor:surfaceControl,color:inkStrong,fontSize:13.5,fontWeight:500,lineHeight:1.5,cursor:pointer},
            onChange:/** @param {import('react').ChangeEvent<HTMLSelectElement>} e */ e=>save('language',e.target.value)},
            h('option',{value:'auto',style:option},t('auto')),
            Object.entries(languages).map(([id,label])=>h('option',{key:id,value:id,style:option},label)))),
        setting('extendedChecks','extendedNote',extendedChecks,()=>save('extendedChecks',!extendedChecks)),
        h('p',{style:{...copy,marginTop:6,fontWeight:500,color:inkStrong}},t('scope')),
        h('section',{'aria-labelledby':baseId+'-rules',style:{marginTop:26,paddingBottom:24}},
          h('h3',{id:baseId+'-rules',style:{margin:0,fontSize:16,fontWeight:650,lineHeight:1.5}},t('checks')),
          h('p',{style:{...copy,marginTop:2,marginBottom:6}},t('checksNote')),
          rules.map(id=>{
            const checked=selected.includes(id)
            return setting(id,id+'Desc',checked,
              ()=>save('rules',rules.filter(k=>k===id?!checked:selected.includes(k))),true)
          })))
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
            const deadline=setTimeout(()=>{
              abort.abort()
              setForm(null)
            },10000)
            async function connect(){
              const result=await ctx.connection.rpc.call('/api','pluginInventory/list',{args:{}},abort.signal)
              if(abort.signal.aborted)return
              const entries=result.value?.entries?.filter(e=>e.moduleName===ns&&e.enabled&&e.fiberPhase==='active')
              if(!result.ok||entries?.length!==1)return setForm(null)
              setForm(ctx.configForms.get(entries[0].entryId.replace(/^include:/,'')))
            }
            connect().catch(()=>{if(!abort.signal.aborted)setForm(null)}).finally(()=>clearTimeout(deadline))
            return ()=>{
              clearTimeout(deadline)
              abort.abort()
            }
          },[attempt])
          const liveText=status==='saving'||status==='saved'?t(status):''
          return h('section',{style:{overflowY:'auto',height:'100%',paddingBlockStart:18,
            boxSizing:'border-box',fontSize:15,lineHeight:1.6,wordBreak:'keep-all',overflowWrap:'anywhere'}},
            h('div',{style:{...column,marginBottom:11}},
              h('div',{style:headerRow},
                h('h2',{style:{margin:0,fontSize:18,fontWeight:650,lineHeight:1.35,color:inkStrong}},'Blindspot'),
                h('span',{role:'status','aria-live':'polite',style:{fontSize:13,fontWeight:500,
                  lineHeight:1.4,color:inkMuted,minHeight:18}},liveText))),
            form?h(Controls,{form,t,retry,status,onStatus:setStatus}):h('div',{style:column},
              form===undefined?h('p',{style:copy},t('loading')):h(Unavailable,{t,retry})))
        }
        /** @param {{sessionId:string,t:Translator,sessions:SessionBindings}} props */
        function Diagnostics({sessionId,t,sessions}){
          const [data,setReport]=React.useState(/** @returns {PanelData|null} */ ()=>null)
          React.useEffect(()=>{
            const binding=sessions.binding(sessionId)
            if(!binding?.session||binding.sessionId!==sessionId||!binding.eventSource?.subscribe)return
            const abort=new AbortController()
            /** @type {ReturnType<typeof setTimeout>|undefined} */
            let timer
            let revision=0
            async function refresh(){
              const ticket=++revision
              try{
                const result=await ctx.connection.rpc.call('/api','blindspot/diagnostics',{args:{sessionId}},
                  AbortSignal.any([abort.signal,AbortSignal.timeout(5000)]))
                if(abort.signal.aborted||ticket!==revision)return
                const value=result.value
                const valid=sessions.binding(sessionId)===binding&&result.ok&&value?.sessionId===sessionId
                setReport(valid&&(value.report?.details?.length||value.persist)?value:null)
              }catch{
                if(!abort.signal.aborted&&ticket===revision)setReport(null)
              }
            }
            const stop=binding.eventSource.subscribe(()=>{
              setReport(null)
              revision++
              clearTimeout(timer)
              timer=setTimeout(refresh,150)
            })
            refresh()
            return ()=>{abort.abort();clearTimeout(timer);stop()}
          },[sessionId,sessions])
          if(!data)return null
          const {report,persist}=data
          const details=report?.details.slice().sort((a,b)=>Number(b.reason==='unguarded')-Number(a.reason==='unguarded'))??[]
          const primary=details[0]
          const failures=persist?.failures?.map(code=>{
            if(code==='duplicate-retry')return t('afterCommit')
            const [cause,step]=code.split('-')
            return t(cause)+(step?' · '+t(step==='retry'?'retrySave':step):'')
          })
          const headline={margin:0,fontSize:14,fontWeight:650,lineHeight:1.5}
          const note={...copy,fontSize:13,marginTop:4}
          const saving=persist?h('section',{style:{marginBottom:14}},
            h('p',{style:headline},t(persist.outcome==='passed'?'persistPassed':persist.outcome==='failed'?'persistFailed':'persistUnknown')),
            h('p',{style:note},t('persist')),
            failures?.map((failure,i)=>h('p',{style:{...note,fontWeight:500},key:i},failure)),
            h('p',{style:{...note,color:inkStrong}},t('persistAction')),
            h('p',{style:mono},persist.checker)):null
          const text=primary?h('section',{style:{marginBottom:12}},
            h('p',{style:headline},t(primary.reason)),
            h('p',{style:note},t('text')),
            h('p',{style:{margin:'8px 0 12px',lineHeight:1.55,fontSize:13.5}},
              h('strong',{style:{fontWeight:600}},t('next')+' · '),t('action')),
            h('p',{style:{...note,fontSize:12.5}},t('basis')+' · '+t('location')),
            details.map((d,i)=>h('div',{key:i,style:{marginTop:5}},
              i?h('p',{style:{margin:0,fontWeight:500}},t(d.reason)):null,
              h('div',{style:{...switchRow,flexWrap:'wrap',gap:'2px 8px'}},
                h('span',null,t(d.source)+(d.member?' ['+d.member+']':'')+' #'+d.input),
                h('span',{style:{...mono,fontSize:13,color:inkStrong}},
                  [d.block||'—',d.line,d.column].map(v=>v??'—').join(':'))))),
            report?.omitted?h('p',{style:note},t('more')+' · '+report.omitted):null):null
          const first=persist?.outcome==='failed'&&primary?.reason!=='unguarded'
          return h('div',{style:{minWidth:0,overflowWrap:'anywhere',textAlign:'start',fontSize:13,
            lineHeight:1.55,padding:'4px 6px 6px',wordBreak:'keep-all'}},
            first?saving:text,first?text:saving,
            h('p',{style:{...note,fontSize:12.5}},t('panelScope')))
        }
        ctx.inject?.(['sessions'],scope=>{
          const name='conversation.session.panel.section'
          scope.slots.inject(name,()=>scope.slots.register({
            name,id:ns,order:90,label:()=>'Blindspot',locale:ns,inject:id=>({panelId:id})
          },({sessionId,panelId,t=ctx.locale.bind(ns)})=>
            typeof sessionId==='string'&&sessionId&&panelId===sessionId?
              h(Diagnostics,{key:sessionId,sessionId,t,sessions:scope.sessions}):null))
        })
        ctx.effect(()=>ctx.slots.inject('settings.section',()=>ctx.slots.register({
          name:'settings.section',id:ns,order:93,label:()=>'Blindspot',locale:ns,inject:()=>({})
        },Page)))
      }
    }
  }
})
