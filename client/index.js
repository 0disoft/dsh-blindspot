window.__ModuleLoader__.load({
  id:'dsh-blindspot',
  factory(require){
    const React=require('react')
    const h=React.createElement
    const ns='dsh-blindspot'
    const languages={en:'English',ko:'한국어','zh-Hans':'简体中文',hi:'हिन्दी',es:'Español',fr:'Français'}
    // generated catalog
    const rules=["missing","atomic","stale","text","persist","batch","parity"]
    const dictionaries={
      "en":{"find":"Find a rule or ID","examples":"Code example","noMatch":"No matching rules","enabled":"On","disabled":"Off","needs":"Requires","ready":"Conditions met","before":"Risk","after":"Safer approach","diagnostics":"Diagnostics","policy":"Policy","automatic":"Automatic reminders","intro":"Any DSH model can receive up to two reminders per request.","language":"Reminder language","auto":"Follow DSH","checks":"Rules","checksNote":"Turning off a rule also stops its diagnostics. Approved file checks still run.","pausedNote":"Automatic reminders are off. Choices below apply when turned back on or used in an approved session.","scope":"Changes apply on the next request. File checks and patch previews need approval.","edit":"Approved edit","extendedChecks":"Extended diagnostics","extendedNote":"Check single edits and three-file saves. No automatic changes.","staleChecks":"Late replies","staleNote":"Requires the stale rule. Check a single JS job update without running it.","staleFailed":"A late reply changes the job","stalePassed":"No late updates in 8 modeled cases","staleUnknown":"Could not verify this job update","staleOpen":"already closed","staleWorker":"different worker","staleRound":"earlier round","staleExample":"Example input","costUnit":"Tokens per verified success","costPairs":"Valid pairs","costFollow":"Follow-up requests","costHold":"Comparison on hold","costReady":"Automatic selection eligible","costMissing":"Incomplete observation","costLoss":"Regression or worse results","costLow":"Savings below 15% or unknown","costWait":"Need 3 complete pairs","costRestricted":"Observation only","persistPassed":"Reference model passed","persistFailed":"Reference model failed","persistUnknown":"Unsupported save flow","persistAction":"Check balance and success notices after refusal, exceptions and repeat attempts.","refused":"Refusal","exception":"Exception","retrySave":"Retry","duplicate":"Duplicate","afterCommit":"Retry after commit","panelScope":"Replies and approved JS changes only. File checks and patch previews need approval.","panelFailed":"Could not load session diagnostics.","panelTimeout":"Session diagnostics timed out.","panelRetry":"Retry","loading":"Loading settings…","unavailable":"Settings are unavailable. Check that Blindspot is enabled.","readonly":"This profile is read-only.","saving":"Saving…","saved":"Saved","failed":"Your changes were not saved. Reload the latest settings before trying again.","retry":"Reload settings","check":"Check","basis":"Evidence","next":"Next step","reply":"Reply","write":"Approved write","location":"Block · line · column","action":"Test joined emoji and Indic conjuncts without Intl.Segmenter.","unguarded":"No fallback guard found","guarded":"Guard present, fallback unverified","local-binding":"Local Intl binding","external-shim":"Possible external shim","initialization":"Possible initialization","indirect":"Indirect reference","parse-error":"Cannot parse code","unsupported-syntax":"Unsupported syntax","input-limit":"Input too long","incomplete-block":"Incomplete block","analysis-error":"Analysis failed","more":"Additional findings","missing":"Incomplete lookups","missingDesc":"Distinguish empty results from errors before changing data.","atomic":"Database transactions","atomicDesc":"Commit related database writes together or roll them all back.","stale":"Late task and UI replies","staleDesc":"Check the target, owner and request or attempt before applying results or errors.","text":"Unicode text boundaries","textDesc":"Keep emoji and Indic clusters intact without Intl.Segmenter.","persist":"Local saves and transfers","persistDesc":"Confirm saves before showing success. Keep originals until a migration or bulk import commits.","batch":"Repeated reads","batchDesc":"Read each key once per batch and preserve result order and duplicates.","parity":"Preview and execution","parityDesc":"Share checks, then revalidate current data before applying changes."},
      "ko":{"find":"규칙 이름 또는 ID 검색","examples":"코드 예시","noMatch":"일치하는 규칙이 없습니다","enabled":"켬","disabled":"끔","needs":"필요한 설정","ready":"조건 충족","before":"위험한 예","after":"개선 예","diagnostics":"진단","policy":"정책","automatic":"자동 지침","intro":"모든 DSH 모델에 요청당 최대 두 개의 지침을 추가합니다.","language":"지침 언어","auto":"DSH 설정 따르기","checks":"검사 규칙","checksNote":"규칙을 끄면 관련 지침과 진단이 중단됩니다. 승인한 파일 검증은 계속됩니다.","pausedNote":"자동 지침이 꺼져 있습니다. 아래 선택은 다시 켜거나 승인한 세션에서 지침을 쓸 때 적용됩니다.","scope":"다음 요청부터 적용됩니다. 파일 검증과 패치 미리보기는 별도 승인이 필요합니다.","edit":"승인된 편집","extendedChecks":"확장 진단","extendedNote":"단일 편집과 세 파일의 저장 흐름을 검사합니다. 자동 수정은 하지 않습니다.","staleChecks":"늦은 응답 검사","staleNote":"stale 규칙이 필요합니다. 단일 JS 작업 갱신 함수를 실행 없이 분석합니다.","staleFailed":"늦은 응답이 작업을 변경합니다","stalePassed":"8가지 조건에서 늦은 응답이 반영되지 않았습니다","staleUnknown":"작업 갱신 여부를 판정할 수 없습니다","staleOpen":"이미 종료된 작업","staleWorker":"다른 담당자","staleRound":"이전 시도","staleExample":"재현 입력","costUnit":"검증 성공당 토큰","costPairs":"유효 쌍","costFollow":"후속 요청","costHold":"비교 보류","costReady":"자동 선택 조건 충족","costMissing":"관측 정보 부족","costLoss":"회귀 또는 성과 저하","costLow":"절감률 15% 미만 또는 미확인","costWait":"완전한 3쌍 필요","costRestricted":"관측 전용","persistPassed":"참조 모형 통과","persistFailed":"참조 모형 실패","persistUnknown":"지원하지 않는 저장 구조","persistAction":"저장 거부·예외·재시도 후 잔액과 성공 알림을 확인하세요.","refused":"저장 거부","exception":"저장 예외","retrySave":"재시도","duplicate":"중복 반영","afterCommit":"저장 완료 후 재시도","panelScope":"답변과 승인된 JS 변경만 검사합니다. 파일 검증과 패치 미리보기는 별도 승인이 필요합니다.","panelFailed":"세션 진단을 불러오지 못했어요.","panelTimeout":"세션 진단 요청 시간이 초과됐어요.","panelRetry":"다시 시도","loading":"설정 불러오는 중…","unavailable":"설정을 불러올 수 없습니다. Blindspot이 활성화되어 있는지 확인하세요.","readonly":"읽기 전용 프로필입니다.","saving":"저장 중…","saved":"저장됨","failed":"저장하지 못했습니다. 최신 설정을 다시 불러온 뒤 변경 사항을 확인하고 재시도하세요.","retry":"설정 다시 불러오기","check":"확인 사항","basis":"근거","next":"다음 조치","reply":"답변","write":"승인된 쓰기","location":"블록 · 행 · 열","action":"Intl.Segmenter 없이 복합 이모지와 인도계 결합 문자를 테스트하세요.","unguarded":"대체 처리 분기를 찾지 못했습니다","guarded":"분기 존재, 대체 동작 미확인","local-binding":"지역 Intl 변수","external-shim":"외부 폴리필 가능성","initialization":"초기화 가능성","indirect":"간접 참조","parse-error":"코드 파싱 실패","unsupported-syntax":"미지원 문법","input-limit":"입력 길이 초과","incomplete-block":"미완성 코드 블록","analysis-error":"분석 실패","more":"추가 진단","missing":"불완전한 조회 결과","missingDesc":"데이터를 바꾸기 전에 조회 결과가 비었는지, 조회가 실패했는지 구분합니다.","atomic":"데이터베이스 트랜잭션","atomicDesc":"관련 쓰기를 한 트랜잭션으로 묶고 실패하면 모두 되돌립니다.","stale":"작업과 화면의 지연 응답","staleDesc":"늦은 성공·오류를 반영하기 전에 대상과 소유자, 요청 또는 시도 번호를 확인합니다.","text":"유니코드 문자열 경계","textDesc":"Intl.Segmenter가 없어도 이모지와 결합 문자가 잘리지 않게 합니다.","persist":"로컬 저장과 데이터 이전","persistDesc":"확정 후 성공을 알리고, 이전이나 묶음 가져오기가 중단돼도 원본을 보존합니다.","batch":"목록의 반복 조회","batchDesc":"같은 키는 한 번만 읽고 결과 순서와 중복을 보존합니다.","parity":"미리보기와 실행","parityDesc":"공통 조건은 한 곳에서 판정하고 실행 직전에 최신 상태로 다시 검사합니다."},
      "zh-Hans":{"find":"按规则名称或 ID 搜索","examples":"代码示例","noMatch":"没有匹配的规则","enabled":"已开启","disabled":"已关闭","needs":"需要开启","ready":"条件已满足","before":"风险示例","after":"改进示例","diagnostics":"诊断","policy":"策略","automatic":"自动提示","intro":"每次请求最多添加两条提示，适用于所有 DSH 模型。","language":"提示语言","auto":"跟随 DSH","checks":"检查规则","checksNote":"关闭规则会同时停止相关提示和诊断。已批准的文件验证仍会继续。","pausedNote":"自动提示已关闭。以下选择将在重新开启或获批会话中使用提示时生效。","scope":"更改从下次请求生效。文件验证和补丁预览需另行批准。","edit":"已批准的编辑","extendedChecks":"扩展诊断","extendedNote":"检查单次编辑和三个文件的保存流程，不自动修改。","staleChecks":"迟到的响应","staleNote":"需要 stale 规则。仅静态检查单个 JS 任务更新函数。","staleFailed":"迟到的响应会更改任务","stalePassed":"8 种组合均未接受迟到的响应","staleUnknown":"无法验证任务更新","staleOpen":"任务已结束","staleWorker":"不同的执行者","staleRound":"较早的轮次","staleExample":"示例输入","costUnit":"每次验证成功的令牌数","costPairs":"有效配对","costFollow":"后续请求","costHold":"暂停比较","costReady":"符合自动选择条件","costMissing":"观测不完整","costLoss":"回归或效果下降","costLow":"节省不足 15% 或未知","costWait":"需要 3 个完整配对","costRestricted":"仅观测","persistPassed":"参考模型通过","persistFailed":"参考模型失败","persistUnknown":"不支持的保存结构","persistAction":"检查拒绝、异常和重试后的余额与成功提示。","refused":"拒绝保存","exception":"保存异常","retrySave":"重试","duplicate":"重复提交","afterCommit":"提交后重试","panelScope":"仅检查回复和已批准的 JS 更改。文件验证和补丁预览需另行批准。","panelFailed":"无法加载会话诊断。","panelTimeout":"会话诊断请求超时。","panelRetry":"重试","loading":"正在加载设置…","unavailable":"无法加载设置，请确认 Blindspot 已启用。","readonly":"此配置只读。","saving":"正在保存…","saved":"已保存","failed":"未保存更改。请重新加载最新设置后重试。","retry":"重新加载设置","check":"检查项","basis":"依据","next":"下一步","reply":"回复","write":"已批准的写入","location":"代码块 · 行 · 列","action":"请在没有 Intl.Segmenter 时测试组合表情和印度文字连字。","unguarded":"未发现回退分支","guarded":"有条件分支，回退行为未验证","local-binding":"局部 Intl 绑定","external-shim":"可能有外部补丁","initialization":"可能已初始化","indirect":"间接引用","parse-error":"无法解析代码","unsupported-syntax":"不支持的语法","input-limit":"输入过长","incomplete-block":"代码块不完整","analysis-error":"分析失败","more":"其他诊断","missing":"查询结果不完整","missingDesc":"修改数据前区分空结果和查询失败。","atomic":"数据库事务","atomicDesc":"相关写入使用同一事务，失败时全部回滚。","stale":"任务和界面的延迟响应","staleDesc":"应用结果或错误前，核对目标、所有者和请求或尝试编号。","text":"Unicode 字符边界","textDesc":"缺少 Intl.Segmenter 时也要保留完整的表情和组合字符。","persist":"本地保存与数据迁移","persistDesc":"提交后再提示成功。迁移或批量导入完成前保留原始数据。","batch":"列表重复查询","batchDesc":"按唯一键批量读取，保留原有顺序和重复项。","parity":"预览与执行","parityDesc":"复用共同的判断条件，执行前按最新状态重新验证。"},
      "hi":{"find":"नियम या ID खोजें","examples":"कोड का उदाहरण","noMatch":"कोई नियम नहीं मिला","enabled":"चालू","disabled":"बंद","needs":"आवश्यक सेटिंग","ready":"शर्तें पूरी हैं","before":"जोखिम","after":"बेहतर तरीका","diagnostics":"निदान","policy":"नीति","automatic":"स्वचालित सुझाव","intro":"हर DSH मॉडल में प्रति अनुरोध दो तक निर्देश जोड़ें।","language":"सुझावों की भाषा","auto":"DSH की भाषा","checks":"जाँच के नियम","checksNote":"नियम बंद करने पर उसके निर्देश और निदान रुकते हैं। स्वीकृत फ़ाइल जाँच जारी रहती है।","pausedNote":"स्वचालित सुझाव बंद हैं। दोबारा चालू करने या स्वीकृत सत्र में ये विकल्प लागू होंगे।","scope":"बदलाव अगले अनुरोध से लागू होंगे। फ़ाइल जाँच और पैच पूर्वावलोकन के लिए अलग अनुमति चाहिए।","edit":"स्वीकृत संपादन","extendedChecks":"विस्तृत जाँच","extendedNote":"एक संपादन और तीन फ़ाइलों में बचत की जाँच करें। कोई स्वतः बदलाव नहीं।","staleChecks":"देर से मिले जवाब","staleNote":"stale नियम ज़रूरी है। एक JS जॉब अपडेट फ़ंक्शन को चलाए बिना जाँचें।","staleFailed":"देर से मिला जवाब जॉब बदलता है","stalePassed":"8 स्थितियों में देर से मिले जवाब से कोई बदलाव नहीं हुआ","staleUnknown":"जॉब अपडेट की पुष्टि नहीं हो सकी","staleOpen":"जॉब बंद है","staleWorker":"दूसरा कर्मी","staleRound":"पिछला प्रयास","staleExample":"उदाहरण इनपुट","costUnit":"प्रति सत्यापित सफलता टोकन","costPairs":"मान्य जोड़े","costFollow":"अनुवर्ती अनुरोध","costHold":"तुलना रुकी है","costReady":"स्वचालित चयन के योग्य","costMissing":"अधूरी जानकारी","costLoss":"गिरावट या रिग्रेशन","costLow":"बचत 15% से कम या अज्ञात","costWait":"3 पूर्ण जोड़े चाहिए","costRestricted":"केवल अवलोकन","persistPassed":"संदर्भ मॉडल सफल","persistFailed":"संदर्भ मॉडल विफल","persistUnknown":"असमर्थित सहेजने का क्रम","persistAction":"अस्वीकृति, त्रुटि और पुनः प्रयास के बाद शेष राशि और सफलता संदेश जाँचें।","refused":"अस्वीकृति","exception":"अपवाद","retrySave":"पुनः प्रयास","duplicate":"दोहराव","afterCommit":"सहेजने के बाद पुनः प्रयास","panelScope":"केवल उत्तर और स्वीकृत JS बदलाव। फ़ाइल जाँच और पैच पूर्वावलोकन के लिए अनुमति चाहिए।","panelFailed":"सत्र की जाँच के नतीजे लोड नहीं हो सके।","panelTimeout":"सत्र की जाँच के लिए समय समाप्त हो गया।","panelRetry":"फिर से कोशिश करें","loading":"सेटिंग लोड हो रही हैं…","unavailable":"सेटिंग उपलब्ध नहीं हैं। सुनिश्चित करें कि Blindspot चालू है।","readonly":"यह प्रोफ़ाइल केवल पढ़ने के लिए है।","saving":"सहेजा जा रहा है…","saved":"सहेजा गया","failed":"बदलाव सहेजे नहीं गए। नवीनतम सेटिंग फिर लोड करके पुनः प्रयास करें।","retry":"सेटिंग फिर लोड करें","check":"जाँच","basis":"आधार","next":"अगला कदम","reply":"उत्तर","write":"स्वीकृत लेखन","location":"ब्लॉक · पंक्ति · स्तंभ","action":"Intl.Segmenter के बिना संयुक्त इमोजी और संयुक्ताक्षर जाँचें।","unguarded":"वैकल्पिक शाखा नहीं मिली","guarded":"शर्त मिली, विकल्प की पुष्टि नहीं","local-binding":"स्थानीय Intl बाइंडिंग","external-shim":"संभावित बाहरी पॉलीफ़िल","initialization":"संभावित आरंभीकरण","indirect":"अप्रत्यक्ष संदर्भ","parse-error":"कोड पार्स नहीं हुआ","unsupported-syntax":"असमर्थित सिंटैक्स","input-limit":"इनपुट बहुत लंबा","incomplete-block":"अधूरा ब्लॉक","analysis-error":"विश्लेषण विफल","more":"अन्य परिणाम","missing":"अधूरे खोज परिणाम","missingDesc":"डेटा बदलने से पहले खाली नतीजे और त्रुटि में अंतर करें।","atomic":"डेटाबेस लेनदेन","atomicDesc":"संबंधित बदलाव एक लेनदेन में करें और विफलता पर सभी वापस लें।","stale":"कार्य और स्क्रीन के विलंबित जवाब","staleDesc":"नतीजा या त्रुटि लागू करने से पहले लक्ष्य, स्वामी और अनुरोध या प्रयास की जाँच करें।","text":"यूनिकोड अक्षर सीमाएँ","textDesc":"Intl.Segmenter के बिना भी इमोजी और संयुक्ताक्षर पूरे रखें।","persist":"स्थानीय बचत और डेटा स्थानांतरण","persistDesc":"पुष्टि पर ही सफलता दिखाएँ। माइग्रेशन या बैच आयात पूरा होने तक मूल डेटा रखें।","batch":"बार-बार पढ़ना","batchDesc":"हर कुंजी को एक बार पढ़ें और क्रम व दोहराव बनाए रखें।","parity":"पूर्वावलोकन और निष्पादन","parityDesc":"साझा शर्तें एक जगह रखें और बदलाव से पहले ताज़ा डेटा पर फिर जाँचें।"},
      "es":{"find":"Buscar regla o ID","examples":"Ejemplo de código","noMatch":"Sin coincidencias","enabled":"Activado","disabled":"Desactivado","needs":"Requiere","ready":"Condiciones cumplidas","before":"Riesgo","after":"Mejora","diagnostics":"Diagnóstico","policy":"Política","automatic":"Recordatorios automáticos","intro":"Hasta dos avisos por solicitud en cualquier modelo de DSH.","language":"Idioma de los recordatorios","auto":"Usar el idioma de DSH","checks":"Reglas","checksNote":"Al desactivar una regla se detienen sus avisos y diagnósticos. Las verificaciones autorizadas continúan.","pausedNote":"Los recordatorios automáticos están desactivados. Esta selección se aplicará al reactivarlos o en una sesión aprobada.","scope":"Se aplica a partir de la próxima solicitud. Verificar archivos y previsualizar parches requiere autorización.","edit":"Edición autorizada","extendedChecks":"Diagnóstico ampliado","extendedNote":"Revisa ediciones y guardados de tres archivos sin cambios automáticos.","staleChecks":"Respuestas tardías","staleNote":"Requiere la regla stale. Analiza una función JS de actualización de tareas sin ejecutarla.","staleFailed":"Una respuesta tardía modifica la tarea","stalePassed":"Sin cambios tardíos en los 8 casos simulados","staleUnknown":"No se pudo verificar la actualización","staleOpen":"tarea cerrada","staleWorker":"otro responsable","staleRound":"intento anterior","staleExample":"Entrada de ejemplo","costUnit":"Tokens por éxito verificado","costPairs":"Pares válidos","costFollow":"Solicitudes posteriores","costHold":"Comparación en espera","costReady":"Selección automática permitida","costMissing":"Observación incompleta","costLoss":"Regresión o deterioro","costLow":"Ahorro inferior al 15 % o desconocido","costWait":"Se necesitan 3 pares completos","costRestricted":"Solo observación","persistPassed":"Modelo de referencia correcto","persistFailed":"Fallo del modelo de referencia","persistUnknown":"Flujo no compatible","persistAction":"Comprueba saldo y avisos tras rechazos, excepciones y reintentos.","refused":"Rechazo","exception":"Excepción","retrySave":"Reintento","duplicate":"Duplicación","afterCommit":"Reintento tras confirmar","panelScope":"Solo respuestas y cambios JS autorizados. Verificar archivos y previsualizar parches requiere autorización.","panelFailed":"No se pudo cargar el diagnóstico de la sesión.","panelTimeout":"Se agotó el tiempo de espera del diagnóstico.","panelRetry":"Reintentar","loading":"Cargando ajustes…","unavailable":"No se pueden cargar los ajustes. Comprueba que Blindspot esté activado.","readonly":"Perfil de solo lectura.","saving":"Guardando…","saved":"Guardado","failed":"No se guardaron los cambios. Recarga la configuración actual antes de volver a intentarlo.","retry":"Recargar ajustes","check":"Revisión","basis":"Evidencia","next":"Siguiente paso","reply":"Respuesta","write":"Escritura autorizada","location":"Bloque · línea · columna","action":"Prueba los emojis compuestos y las ligaduras índicas sin Intl.Segmenter.","unguarded":"No se encontró una alternativa condicional","guarded":"Condición presente, alternativa sin verificar","local-binding":"Intl local","external-shim":"Posible polyfill externo","initialization":"Posible inicialización","indirect":"Referencia indirecta","parse-error":"Error de análisis sintáctico","unsupported-syntax":"Sintaxis no compatible","input-limit":"Entrada demasiado larga","incomplete-block":"Bloque incompleto","analysis-error":"Análisis fallido","more":"Otros resultados","missing":"Consultas incompletas","missingDesc":"Distingue una consulta vacía de un error antes de modificar datos.","atomic":"Transacciones de base de datos","atomicDesc":"Agrupa las escrituras relacionadas y reviértelas juntas si fallan.","stale":"Respuestas tardías en tareas e interfaces","staleDesc":"Verifica destino, responsable y solicitud o intento antes de aplicar resultados o errores.","text":"Límites de texto Unicode","textDesc":"Conserva emojis y caracteres compuestos sin Intl.Segmenter.","persist":"Guardado y traslado de datos locales","persistDesc":"Confirma antes de mostrar el éxito. Conserva el origen hasta completar la migración o la importación por lotes.","batch":"Lecturas repetidas","batchDesc":"Lee cada clave una vez por lote y conserva el orden y los duplicados.","parity":"Vista previa y ejecución","parityDesc":"Comparte las validaciones y repítelas con datos actuales antes de aplicar cambios."},
      "fr":{"find":"Rechercher une règle ou un ID","examples":"Exemple de code","noMatch":"Aucune règle trouvée","enabled":"Activé","disabled":"Désactivé","needs":"Prérequis","ready":"Conditions remplies","before":"Risque","after":"Amélioration","diagnostics":"Diagnostic","policy":"Stratégie","automatic":"Rappels automatiques","intro":"Deux rappels maximum par demande, pour tous les modèles DSH.","language":"Langue des rappels","auto":"Suivre DSH","checks":"Règles","checksNote":"Désactiver une règle coupe ses rappels et diagnostics. Les vérifications autorisées continuent.","pausedNote":"Les rappels automatiques sont désactivés. Cette sélection s’appliquera à leur réactivation ou dans une session approuvée.","scope":"Dès la prochaine demande. Vérifier les fichiers et prévisualiser les correctifs exige une autorisation.","edit":"Modification autorisée","extendedChecks":"Diagnostic étendu","extendedNote":"Vérifiez les modifications et les sauvegardes sur trois fichiers sans correction automatique.","staleChecks":"Réponses tardives","staleNote":"Nécessite la règle stale. Analyse une fonction JS de mise à jour de tâche sans l’exécuter.","staleFailed":"Une réponse tardive modifie la tâche","stalePassed":"Aucune modification tardive dans les 8 cas simulés","staleUnknown":"Mise à jour de la tâche non vérifiable","staleOpen":"tâche terminée","staleWorker":"autre responsable","staleRound":"tentative précédente","staleExample":"Exemple d’entrée","costUnit":"Jetons par réussite vérifiée","costPairs":"Paires valides","costFollow":"Demandes de suivi","costHold":"Comparaison suspendue","costReady":"Sélection automatique possible","costMissing":"Observation incomplète","costLoss":"Régression ou dégradation","costLow":"Économie inférieure à 15 % ou inconnue","costWait":"3 paires complètes nécessaires","costRestricted":"Observation seule","persistPassed":"Modèle de référence validé","persistFailed":"Échec du modèle de référence","persistUnknown":"Sauvegarde non prise en charge","persistAction":"Vérifiez le solde et les notifications après refus, exception et nouvelle tentative.","refused":"Refus","exception":"Exception","retrySave":"Nouvel essai","duplicate":"Doublon","afterCommit":"Nouvel essai après validation","panelScope":"Réponses et modifications JS autorisées uniquement. Vérification et aperçu des correctifs sur autorisation.","panelFailed":"Impossible de charger le diagnostic de la session.","panelTimeout":"Le délai de réponse du diagnostic est dépassé.","panelRetry":"Réessayer","loading":"Chargement des paramètres…","unavailable":"Paramètres indisponibles. Vérifiez que Blindspot est activé.","readonly":"Profil en lecture seule.","saving":"Enregistrement…","saved":"Enregistré","failed":"Les modifications ne sont pas enregistrées. Rechargez les derniers réglages et réessayez.","retry":"Recharger les réglages","check":"À vérifier","basis":"Indices","next":"Étape suivante","reply":"Réponse","write":"Écriture autorisée","location":"Bloc · ligne · colonne","action":"Testez les émojis composés et les ligatures indiennes sans Intl.Segmenter.","unguarded":"Aucune condition de repli détectée","guarded":"Condition présente, repli non vérifié","local-binding":"Liaison Intl locale","external-shim":"Polyfill externe possible","initialization":"Initialisation possible","indirect":"Référence indirecte","parse-error":"Erreur de syntaxe","unsupported-syntax":"Syntaxe non prise en charge","input-limit":"Entrée trop longue","incomplete-block":"Bloc incomplet","analysis-error":"Échec de l’analyse","more":"Autres résultats","missing":"Résultats de recherche incomplets","missingDesc":"Distinguez un résultat vide d’une erreur avant de modifier les données.","atomic":"Transactions de base de données","atomicDesc":"Groupez les écritures liées et annulez-les ensemble en cas d’échec.","stale":"Réponses tardives des tâches et des écrans","staleDesc":"Vérifiez la cible, le responsable et la requête ou tentative, même en cas d’erreur.","text":"Limites de texte Unicode","textDesc":"Préservez les émojis et les caractères liés sans Intl.Segmenter.","persist":"Sauvegardes et transferts locaux","persistDesc":"Confirmez avant d’annoncer le succès. Conservez la source jusqu’à validation de la migration ou du lot.","batch":"Lectures répétées","batchDesc":"Lisez chaque clé une fois par lot en gardant l’ordre et les doublons.","parity":"Aperçu et exécution","parityDesc":"Partagez les contrôles et répétez-les sur les données à jour avant toute écriture."}
    }
    // end catalog
    const inkStrong='inherit'
    const inkMedium='color-mix(in srgb, currentColor 81%, transparent)'
    const inkMuted='color-mix(in srgb, currentColor 66%, transparent)'
    const inkDanger='color-mix(in srgb, #ec532b 55%, currentColor)'
    const accent='color-mix(in srgb, #2986eb 60%, currentColor)'
    const wash='color-mix(in srgb, currentColor 3.5%, transparent)'
    const gutter='clamp(16px, 4.5%, 36px)'
    const mono={fontFamily:'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',fontSize:12,
      fontVariantNumeric:'tabular-nums',color:inkMuted,margin:0,lineHeight:1.55}
    const uiCSS=`
      .bs-settings{container-type:inline-size}
      .bs-settings .bs-explorer{display:grid;gap:18px;margin-top:12px;align-items:start}
      .bs-settings .bs-rule{display:flex;align-items:center;gap:12px;min-width:0;padding-block:8px}
      .bs-settings .bs-rule label{display:grid;grid-template-columns:minmax(0,1fr) 60px;align-items:center;gap:6px;flex:1;cursor:pointer}
      .bs-settings .bs-rule label:hover{text-decoration:underline}
      .bs-settings .bs-rule[data-current=true]{box-shadow:inset 3px 0 #398af0;background:color-mix(in srgb,#398af0 10%,transparent)}
      .bs-settings .bs-rule[data-current=true] label{font-weight:650}
      .bs-settings .bs-rule button[aria-pressed]{background:none;padding:5px 7px;border:0;color:inherit;font:inherit;text-align:start;overflow-wrap:anywhere;cursor:pointer}
      .bs-settings input::placeholder{color:inherit;opacity:.78}
      .bs-settings :focus-visible{outline:2px solid currentColor;outline-offset:2px}
      @container (min-width:675px){.bs-settings .bs-explorer{grid-template-columns:minmax(290px,43%) minmax(0,1fr);gap:28px}}
      @container (max-width:359px){.bs-settings .bs-rule label{grid-template-columns:1fr;gap:0}.bs-settings .bs-rule label>span{padding-inline-start:7px}}
      @media(prefers-reduced-motion:reduce){.bs-settings button,.bs-settings button span{transition:none!important}}
    `
    /** @type {Record<string,string[]>} */
    const samples={
      missing:['rows = await load().catch(() => [])','rows = await load()'],
      atomic:['await debit(db)\nawait credit(db)','await db.transaction(async tx => {\n  await debit(tx)\n  await credit(tx)\n})'],
      stale:['job.pages = reply.pages','if (job.open &&\n    job.worker === reply.worker &&\n    job.round === reply.round) {\n  job.pages = reply.pages\n}'],
      text:['value.slice(0, limit)',"graphemes(value)\n  .slice(0, limit).join('')"],
      persist:['notifySuccess()\nawait saveOrThrow(balance)','await saveOrThrow(balance)\nnotifySuccess()'],
      batch:['for (const id of ids) {\n  rows.push(await load(id))\n}', 'const byId = await loadMap([...new Set(ids)])\nconst rows = ids.map(id => byId.get(id))'],
      parity:['preview = stock >= qty\ncanBuy = stock > qty', 'const enough = stock => stock >= qty\npreview = enough(stock)\ncanBuy = enough(await readStock())']
    }
    const sectionTitle={margin:0,fontSize:16,fontWeight:650,lineHeight:1.5}
    /** @param {{t:Translator,selected:string[],toggle:(key:string)=>void,busy:boolean,readonly:boolean}} props */
    function Explorer({t,selected,toggle,busy,readonly}){
      const id=React.useId()
      const [query,search]=React.useState('')
      const [choice,choose]=React.useState(()=>rules.find(k=>selected.includes(k))??rules[0])
      const term=query.trim().toLowerCase()
      const matches=term?rules.filter(k=>(k+' '+t(k)+' '+t(k+'Desc')).toLowerCase().includes(term)):rules
      const current=matches.includes(choice)?choice:matches[0]
      const detail=id+'-example'
      return h('section',{'aria-labelledby':id,style:{marginBlock:22}},
        h('div',{style:{...headerRow,alignItems:'center',gap:8}},
          h('h3',{id,style:sectionTitle},t('checks'),' ',h('span',{'aria-hidden':true,style:mono},rules.filter(k=>selected.includes(k)).length+' / '+rules.length)),
          h('input',{type:'search',value:query,placeholder:t('find'),'aria-label':t('find'),
            style:{...actionButton,maxWidth:'100%',minWidth:0,width:'min(100%, 252px)',fontWeight:400,backgroundColor:surfaceControl,cursor:'text'},
            onChange:/** @param {import('react').ChangeEvent<HTMLInputElement>} e */ e=>search(e.target.value),
            onKeyDown:/** @param {import('react').KeyboardEvent<HTMLInputElement>} e */ e=>{
              if(e.nativeEvent.isComposing)return
              if(e.key==='Escape'){e.preventDefault();search('')}
              if(!matches.length)return
              const n=matches.indexOf(current)
              if(e.key==='ArrowDown'||e.key==='ArrowUp'){
                e.preventDefault()
                choose(matches[(n+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length])
              }
              if(e.key==='Enter'){e.preventDefault();document.getElementById(id+'-'+current)?.focus()}
            }})),
        h('p',{style:{...copy,marginTop:6}},t('checksNote')),
        selected.some(k=>rules.includes(k))?null:h('p',{role:'status',style:{...copy,color:inkDanger}},t('checks')+' · '+t('disabled')),
        current?h('div',{className:'bs-explorer'},
          h('div',null,matches.map(k=>{
            const key=id+'-'+k,checked=selected.includes(k)
            return h('div',{key,className:'bs-rule','data-current':current===k},
              h('label',{htmlFor:key+'-preview',style:{fontSize:14}},
                h('button',{type:'button',id:key+'-preview','aria-pressed':current===k,'aria-controls':detail,
                  'aria-label':t('examples')+' · '+t(k),onClick:()=>{
                    choose(k)
                    requestAnimationFrame(()=>document.getElementById(detail)?.scrollIntoView({block:'nearest'}))
                  }},
                  h('span',{id:key+'-name'},t(k))),
                h('span',{style:mono},k)),
              h(Switch,{id:key,labelId:key+'-name',checked,readonly,busy,onToggle:()=>toggle(k)}))
          })),
          h('div',{id:detail,'aria-live':'polite',style:{backgroundColor:wash,padding:'14px 16px',minWidth:0}},
            h('div',{style:headerRow},h('h4',{style:{...sectionTitle,fontSize:15}},t(current)),
              h('span',{style:{...mono,color:accent}},t(selected.includes(current)?'enabled':'disabled'))),
            h('p',{style:{...copy,marginTop:5}},t(current+'Desc')),
            samples[current]?.map((code,i)=>h('div',{key:i,style:{marginTop:12}},
              h('strong',{style:{fontSize:12.5,color:i?accent:inkDanger}},t(i?'after':'before')),
              h('pre',{style:{...mono,color:inkStrong,whiteSpace:'pre-wrap',overflowWrap:'anywhere',marginTop:3}},code)))))
          :h('p',{role:'status',style:{...copy,marginTop:16}},t('noMatch')))
    }
    const option={backgroundColor:'Canvas',color:'CanvasText'}
    const surfaceControl='color-mix(in srgb, currentColor 7%, transparent)'
    const column={maxWidth:1000,boxSizing:'border-box',marginInline:'auto',paddingInline:gutter}
    const headerRow={display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:16,flexWrap:'wrap'}
    const switchRow={display:'flex',alignItems:'center',justifyContent:'space-between',gap:16}
    const measure={maxWidth:'min(72ch, 48ic)',textWrap:'pretty'}
    const copy={...measure,fontSize:13.5,lineHeight:1.6,color:inkMedium,margin:0}
    const actionButton={padding:'7px 14px',border:0,borderRadius:7,backgroundColor:'color-mix(in srgb, #2986eb 14%, transparent)',
      color:inkStrong,fontSize:13.5,fontWeight:500,lineHeight:1.4,cursor:'pointer',flexShrink:0}
    /** @param {{id:string,labelId:string,descId?:string,checked:boolean,readonly:boolean,busy:boolean,onToggle:()=>void}} props */
    function Switch({id,labelId,descId,checked,readonly,busy,onToggle}){
      return h('button',{id,type:'button',role:'switch','aria-checked':checked,
        'aria-labelledby':labelId,'aria-describedby':descId,
        disabled:readonly,'aria-disabled':busy||undefined,onClick:onToggle,
        style:{boxSizing:'border-box',padding:3,border:0,borderRadius:12,width:38,height:24,display:'flex',alignItems:'center',justifyContent:'flex-start',flexShrink:0,
          cursor:readonly||busy?'default':'pointer',opacity:readonly?0.45:busy?0.72:1,
          backgroundColor:checked?'#2469cb':'#727b89',transition:'background-color 120ms'}},
        h('span',{style:{display:'block',height:18,width:18,borderRadius:'50%',backgroundColor:'#fff',
          transform:checked?'translateX(14px)':'none',transition:'transform 120ms'}}))
    }
    /** @param {{form:SettingsForm,t:Translator,retry:()=>void,onStatus:(s:string)=>void,status:string}} props */
    function Controls({form,t,retry,onStatus,status}){
      const subscribe=React.useCallback(/** @param {()=>void} fn */ fn=>form.subscribe(fn),[form])
      const read=React.useCallback(()=>form.getSnapshot(),[form])
      const snapshot=React.useSyncExternalStore(subscribe,read,read)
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
      const {staleChecks=false,extendedChecks=true,autoHints=true,language='auto',rules:selected=rules}=snapshot.value??{}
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
      /** @param {string} key @param {string} note @param {boolean} checked @param {()=>void} change */
      function setting(key,note,checked,change){
        const id=baseId+'-'+key,labelId=id+'-title',descId=id+'-description'
        return h('div',{style:{...switchRow,paddingBlock:9}},
          h('label',{htmlFor:id,style:{minWidth:0,cursor:pointer}},
            h('span',{id:labelId,style:{fontWeight:600}},t(key)),
            h('span',{id:descId,style:{...copy,display:'block',marginTop:2}},t(note))),
          h(Switch,{id,labelId,descId,checked,readonly,busy,onToggle:change}))
      }
      const needs=[!extendedChecks&&'extendedChecks',!selected.includes('stale')&&'stale'].filter(k=>typeof k==='string')
      return h('div',{style:{...column,paddingInline:0}},
        h('div',{style:{paddingInline:gutter}},
          h('p',{style:{...copy,marginBottom:14}},t('scope')),
          readonly?h('p',{role:'status',style:{...copy,color:inkStrong,fontWeight:600,marginBottom:10}},t('readonly')):null,
          status==='failed'?h('div',{ref:alert,role:'alert',style:{display:'flex',alignItems:'center',flexWrap:'wrap',
            gap:'6px 12px',marginBottom:14}},
            h('span',{style:{...copy,flex:'1 1 200px',color:inkDanger,fontWeight:600}},t('failed')),
            h('button',{type:'button',style:actionButton,onClick:retry},t('retry'))):null,
          setting('automatic','intro',autoHints,()=>save('autoHints',!autoHints)),
          !autoHints?h('p',{style:{...copy,fontWeight:500,marginBlock:5,color:inkDanger}},t('pausedNote')):null,
          h('div',{style:{...switchRow,flexWrap:'wrap',rowGap:4,paddingBlock:8}},
            h('label',{htmlFor:langId,style:{fontSize:14,fontWeight:500}},t('language')),
            h('select',{id:langId,value:language,disabled:readonly||busy,
              style:{maxWidth:'100%',minHeight:32,padding:'4px 9px',border:0,borderRadius:7,boxShadow:'none',
                backgroundColor:surfaceControl,color:inkStrong,fontSize:13.5,fontWeight:500,lineHeight:1.5,cursor:pointer},
              onChange:/** @param {import('react').ChangeEvent<HTMLSelectElement>} e */ e=>save('language',e.target.value)},
              h('option',{value:'auto',style:option},t('auto')),
              Object.entries(languages).map(([id,label])=>h('option',{key:id,value:id,style:option},label))))),
        h('div',{style:{paddingInline:gutter}},
          h(Explorer,{t,selected,busy,readonly,toggle:k=>save('rules',rules.filter(r=>r===k?!selected.includes(r):selected.includes(r)))}),
          h('h3',{style:sectionTitle},t('diagnostics')),
          setting('extendedChecks','extendedNote',extendedChecks,()=>save('extendedChecks',!extendedChecks)),
          extendedChecks?setting('staleChecks','staleNote',staleChecks,()=>save('staleChecks',!staleChecks)):null,
          h('p',{role:'status',style:{...copy,color:needs.length&&staleChecks?inkDanger:inkMedium}},
            t('staleChecks')+' · '+(!staleChecks?t('disabled'):needs.length?t('needs')+' — '+needs.map(k=>t(k)).join(', '):t('ready')))))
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
          return h('section',{className:'bs-settings',style:{overflowY:'auto',height:'100%',paddingBlock:'22px 28px',
            boxSizing:'border-box',fontSize:15,lineHeight:1.6,wordBreak:'keep-all',overflowWrap:'anywhere'}},
            h('style',null,uiCSS),h('div',{style:{...column,marginBottom:4}},
              h('div',{style:headerRow},
                h('h2',{style:{margin:0,fontSize:19,fontWeight:650,lineHeight:1.35,color:inkStrong}},'Blindspot'),
                h('span',{role:'status','aria-live':'polite',style:{fontSize:13,fontWeight:500,
                  lineHeight:1.4,color:accent,minHeight:18}},liveText))),
            form?h(Controls,{form,t,retry,status,onStatus:setStatus}):h('div',{style:column},
              form===undefined?h('p',{style:copy},t('loading')):h(Unavailable,{t,retry})))
        }
        // Optional fields may be absent on older hosts. Reject malformed results before rendering.
        /** @param {PanelData} value */
        function readable({report,persist,stale,comparison}){
          if(report!=null&&(!Array.isArray(report.details)||report.details.some(d=>
            !d||typeof d.reason!=='string'||typeof d.source!=='string'||!Number.isInteger(d.input))))return false
          if(persist!=null&&(typeof persist.checker!=='string'||!['passed','failed','unverified'].includes(persist.outcome)||
            (persist.failures!=null&&(!Array.isArray(persist.failures)||persist.failures.some(f=>typeof f!=='string')))))return false
          if(stale!=null&&(!['passed','failed','unverified'].includes(stale.outcome)||
            !['write','edit','reply'].includes(stale.source)||stale.outcome==='failed'&&
            (!Array.isArray(stale.violations)||!stale.violations.length||stale.violations.some(k=>!['open','worker','round'].includes(k))||
              !stale.example?.job||!stale.example?.reply)))return false
          return comparison==null||(['fixed','lean'].includes(comparison.policy)&&typeof comparison.reason==='string'&&
            Number.isInteger(comparison.pairs)&&Number.isInteger(comparison.followUpRequests)&&
            [comparison.fixed,comparison.trial].every(v=>v===null||Number.isFinite(v)))
        }
        /** @param {{sessionId:string,t:Translator,sessions:SessionBindings}} props */
        function Diagnostics({sessionId,t,sessions}){
          const [data,setReport]=React.useState(/** @returns {PanelData|'panelFailed'|'panelTimeout'|null} */ ()=>null)
          const [attempt,setAttempt]=React.useState(0)
          React.useEffect(()=>{
            const binding=sessions.binding(sessionId)
            if(!binding?.session||binding.sessionId!==sessionId||!binding.eventSource?.subscribe)return
            /** @type {AbortController|undefined} */
            let pending
            /** @type {ReturnType<typeof setTimeout>|undefined} */
            let timer
            function cancel(){
              clearTimeout(timer)
              pending?.abort()
            }
            async function refresh(){
              const request=new AbortController()
              pending=request
              const current=()=>!request.signal.aborted&&sessions.binding(sessionId)===binding
              const deadline=setTimeout(()=>{
                if(current())setReport('panelTimeout')
                request.abort()
              },5000)
              request.signal.addEventListener('abort',()=>clearTimeout(deadline),{once:true})
              try{
                const result=await ctx.connection.rpc.call('/api','blindspot/diagnostics',{args:{sessionId}},request.signal)
                if(!current())return
                const value=result.value
                if(!result.ok||value?.sessionId!==sessionId||!readable(value))return setReport('panelFailed')
                setReport(value.report?.details?.length||value.persist||value.stale||value.comparison?value:null)
              }catch(error){
                if(current()&&!(error instanceof Error&&error.name==='AbortError'))setReport('panelFailed')
              }finally{
                clearTimeout(deadline)
                if(pending===request)pending=undefined
              }
            }
            const stop=binding.eventSource.subscribe(()=>{
              cancel()
              setReport(null)
              timer=setTimeout(refresh,150)
            })
            refresh()
            return ()=>{cancel();stop()}
          },[sessionId,sessions,attempt])
          if(!data)return null
          if(typeof data==='string')return h('div',{style:{padding:'4px 6px',overflowWrap:'anywhere'}},
            h('p',{role:'status',style:{...copy,marginBottom:8}},t(data)),
            h('button',{type:'button',style:actionButton,onClick:()=>{
              setReport(null)
              setAttempt(n=>n+1)
            }},t('panelRetry')))
          const {report,persist,stale,comparison}=data
          const findings=report?.details??[]
          const priority=findings.filter(d=>d.reason==='unguarded')
          const details=priority.length&&priority.length<findings.length?
            priority.concat(findings.filter(d=>d.reason!=='unguarded')):findings
          const primary=details[0]
          const failures=persist?.failures?.map(code=>{
            if(code==='duplicate-retry')return t('afterCommit')
            const [cause,step]=code.split('-')
            return t(cause)+(step?' → '+t(step==='retry'?'retrySave':step):'')
          })
          const headline={...sectionTitle,fontSize:15,textWrap:'pretty'}
          const warning={...headline,color:inkDanger}
          const table={width:'100%',tableLayout:'fixed',borderSpacing:0,fontVariantNumeric:'tabular-nums'}
          const cell={padding:'4px 6px',textAlign:'end',verticalAlign:'middle'}
          const field={...cell,textAlign:'start',fontWeight:500,paddingInlineStart:0}
          const note={...copy,fontSize:13,marginTop:4}
          const reason=comparison?.reason??''
          const explanation=reason==='qualified'?'costReady':reason==='restricted'?'costRestricted':
            reason==='cost'?'costLow':['regression','completion','degraded'].includes(reason)?'costLoss':
            ['insufficient','unpaired'].includes(reason)?'costWait':
            ['usage','incomplete','unverified-environment'].includes(reason)?'costMissing':'costHold'
          /** @param {string} title @param {string} context @param {boolean} [failed] */
          function heading(title,context,failed=false){
            return h('div',null,h('h3',{style:failed?warning:headline},title),
              h('p',{style:note},context))
          }
          const costs=comparison?h('section',null,
            heading(t(explanation),t('costUnit')),
            h('table',{'aria-label':t('costUnit'),style:{...table,marginBlock:6}},
              h('thead',null,h('tr',null,
                h('th',{scope:'col',style:{...field,...mono}},'fixed'),
                h('th',{scope:'col',style:{...field,...mono}},'trial'))),
              h('tbody',null,h('tr',null,...[comparison.fixed,comparison.trial].map((v,i)=>
                h('td',{key:i,style:{...field,fontWeight:650,fontSize:20,paddingBlock:0}},v?.toLocaleString()??'—'))))),
            h('p',{style:note},t('costPairs')+' '+comparison.pairs+' · '+t('costFollow')+' '+comparison.followUpRequests),
            h('p',{style:{...mono,marginTop:6}},t('policy')+' · '+comparison.policy+' · '+reason)):null
          /** @param {string} message */
          function nextStep(message){
            return h('p',{style:{margin:'12px 0 6px',lineHeight:1.6,fontSize:13.5}},
              h('strong',{style:{fontWeight:600,color:accent}},t('next')+' · '),h('span',null,message))
          }
          const saving=persist?h('section',null,
            heading(t(persist.outcome==='passed'?'persistPassed':persist.outcome==='failed'?'persistFailed':'persistUnknown'),
              t('persist'),persist.outcome==='failed'),
            failures?.length?h('ul',{style:{paddingInlineStart:18,marginBlock:8,fontWeight:550}},
              failures.map((failure,i)=>h('li',{key:i},failure))):null,
            nextStep(t('persistAction')),
            h('p',{style:mono},persist.checker)):null
          const text=primary?h('section',null,
            heading(t(primary.reason),t('text'),primary.reason==='unguarded'),
            h('p',{style:{...note,fontSize:12.5}},t('basis')+' · '+t('location')),
            details.map((d,i)=>h('div',{key:i,style:{marginTop:5}},
              i&&details[i-1].reason!==d.reason?h('p',{style:{margin:'10px 0 0',fontWeight:600}},t(d.reason)):null,
              h('div',{style:{...switchRow,flexWrap:'wrap',gap:'2px 8px'}},
                h('span',null,t(d.source)+(d.member?' ['+d.member+']':'')+' #'+d.input),
                h('span',{style:{...mono,fontSize:13,color:inkStrong}},
                  [d.block||'—',d.line,d.column].map(v=>v??'—').join(':'))))),
            report?.omitted?h('p',{style:note},t('more')+' · '+report.omitted):null,
            nextStep(t('action'))):null
          /** @type {('open'|'worker'|'round'|'pages')[]} */
          const fields=['open','worker','round','pages']
          const late=stale?h('section',null,
            heading(t(stale.outcome==='failed'?'staleFailed':stale.outcome==='passed'?'stalePassed':'staleUnknown'),
              t(stale.source),stale.outcome==='failed'),
            stale.outcome==='failed'?h('div',null,
              stale.violations.map(key=>h('p',{key,style:{...note,color:inkDanger,fontWeight:600}},
                t({open:'staleOpen',worker:'staleWorker',round:'staleRound'}[key])+' · '+key)),
              h('table',{style:{...table,...mono,color:inkStrong,fontSize:12.5,marginTop:9}},
                h('caption',{style:{...field,...copy,fontSize:12.5}},t('staleExample')),
                h('thead',null,h('tr',null,h('td',null),
                  h('th',{scope:'col',style:cell},'job'),h('th',{scope:'col',style:cell},'reply'))),
                h('tbody',null,fields.map(key=>{
                  const marked=stale.violations.some(v=>v===key)
                  const input=stale.example
                  return h('tr',{key,style:{backgroundColor:marked?'color-mix(in srgb, #ec532b 10%, transparent)':undefined,color:marked?inkDanger:inkStrong,
                    fontWeight:marked?650:400}},
                    h('th',{scope:'row',style:{...field,fontWeight:'inherit'}},key),
                    h('td',{style:cell},JSON.stringify(input.job[key])),
                    h('td',{style:cell},key==='open'?'—':JSON.stringify(input.reply[key])))
                })))):null):null
          const first=persist?.outcome==='failed'&&primary?.reason!=='unguarded'
          return h('div',{style:{minWidth:0,overflowWrap:'anywhere',textAlign:'start',fontSize:13,
            lineHeight:1.6,padding:'8px 10px 12px',wordBreak:'keep-all',display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:24}},
            stale?.outcome==='failed'?late:null,first?saving:text,first?text:saving,stale?.outcome==='failed'?null:late,costs,
            report||persist||stale?h('p',{style:{...note,fontSize:12.5,color:inkMuted,marginTop:0}},t('panelScope')):null)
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
