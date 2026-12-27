type Translator=(key:string)=>string
interface FormState {
  status:'loading'|'unavailable'|'ready'
  revision?:string|number
  writable:boolean
  value?:{staleChecks?:boolean;extendedChecks?:boolean;autoHints?:boolean; language?:string; rules?:string[]}
}
interface SettingsForm {
  getSnapshot():FormState
  subscribe(listener:()=>void):()=>void
  mutate(ops:{op:'set';path:string[];value:boolean|string|string[]}[],revision?:string|number):Promise<boolean>
}
type PanelData={comparison?:ReturnType<import('../src/contracts.js').Cost['comparison']>;stale?:import('../src/contracts.js').StaleReport;report?:PanelReport|null;persist?:import('../src/contracts.js').PersistReport|null}
type PanelReport=import('../src/contracts.js').PolyfillReport
interface SessionBindings {binding(id:string):{sessionId:string;session:object;eventSource:{subscribe(fn:()=>void):()=>void}}|undefined}
interface ClientContext {
  inject?(services:['sessions'],apply:(scope:ClientContext & {sessions:SessionBindings})=>void):unknown
  configForms:{get(id:string):SettingsForm}
  connection:{rpc:{call(path:string,name:string,input:{args:object},signal:AbortSignal):Promise<{
    ok:boolean; value?:PanelData & {sessionId?:string;entries?:{moduleName:string;entryId:string;enabled:boolean;fiberPhase:string}[]}
  }>}}
  locale:{
    register(namespace:string,dict:Record<string,Record<string,string>>):()=>void
    bind(namespace:string):Translator
    getLocale():{locales:{id:string}[]}
    addLanguage?(language:{id:string;label:string;fallback:string}):void
  }
  effect(fn:()=>()=>void):void
  slots:{
    inject(name:string,register:()=>()=>void):()=>void
    register(slot:{name:'conversation.session.panel.section';id:string;order:number;label:()=>string;locale:string;inject:(id:string)=>{panelId:string}},
      component:React.ComponentType<{sessionId:string;panelId:string;t:Translator}>):()=>void
    register(slot:{name:string;id:string;order:number;label:()=>string;locale:string;inject:()=>object},
      component:React.ComponentType<{t:Translator}>):()=>void
  }
}
interface Window {
  __ModuleLoader__:{load(spec:{
    id:string
    factory(require:(name:'react')=>typeof import('react')):{inject:string[];apply(ctx:ClientContext):void}
  }):void}
}
