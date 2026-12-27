export type Mode = 'verify' | 'repair'
export interface FileScope {
  id: string
  root: string
  identity: string
  file: string
  name: string
  files?: never
}
export interface BundleScope {
  id: string
  root: string
  file: string
  files: FileScope[]
  names: string[]
}
export type Scope = FileScope | BundleScope
export interface Policy {
  checker: string
  transforms: readonly string[]
  maxBytes: number
  maxAttempts: number
  maxMs: number
}
export interface Contract { checker: string; policy: string; inputs: string }
export interface Evidence extends Partial<Contract> {
  outcome: string
  failures?: readonly string[] | null
}
export interface Trial {
  transform: string
  outcome: string
  candidate: string
  changeBytes: number
  blocked?: boolean
  members?: string[]
  control?: number[]
}
export interface Decision {
  trials: Trial[]
  candidate: string | null
  transform: string | null
  selection: string
  attempts: number
}
// Audit entries originate in JSON. Only the hashes have been validated on load.
export interface AuditEntry {hashes: string[]; transform?: unknown; control?: unknown}
export interface Pair extends AuditEntry {transform: string; control: number[] | null}
export interface Incident extends Pair {scope: string; failures: string[]; saved?: boolean}
// Older stop markers may not carry replay inputs. The replay checks them before use.
export interface Stop extends AuditEntry {
  transform: string
  scope: string
  failures: readonly unknown[]
  saved?: boolean
}
export interface Monitoring {state: string; reason?: string; transform?: string; failures?: string[]}
export interface Recovery {id: string; kind: string; state: string; guard?: Monitoring | null}
export interface Fields extends Partial<Decision> {
  before?: string | null
  after?: string | null
  members?: string[]
  attribution?: string
  evidence?: {before: Evidence; after: Evidence}
  verification?: {before?: string; after: string}
  recovery?: Recovery
  ms?: number
}
export interface Row extends Fields {
  id: string
  schema: number
  scope: string
  mode: Mode
  checker: string
  attribution: string
  status: string
  reason: string
  attempts: number
  costTask?: string
  modelCalls: number
  journalId?: string
  execution?: {owner:string; task:string; attempt:number; policy:string; generation:string}
}
export interface Guard {
  inspect(pairs?: AuditEntry[]): void
  track(row: Row | undefined): void
  select(decision: Decision): Decision
  review(transform:string,incident?:Stop): Stop | undefined
  error(): void
  load(): void
  status(): {verifyOnly:boolean; blocked:string[]; last: Monitoring | null}
  clear(reason:string):void
  readonly regressionCount:number
  readonly verifyOnly:boolean
}
export type Cost = ReturnType<typeof import('./cost.mjs').createCost>
export type Journal = ReturnType<typeof import('./journal.mjs').openJournal>
export type Save = (before:string[],expected:string[])=>void
export interface Session {
  scope: Scope
  mode: Mode
  config: Policy
  records: Row[]
  hints: ReturnType<typeof import('./hints.mjs').createHints>
  cost?: Cost
  guard?: Guard
  journal?: Journal
  readonly reuse: 'on'|'off'|'blocked'
  readonly attribution: 'on'|'off'
  record(status:string,reason:string,fields?:Fields):Row
  begin(exec:Exec,expire?:()=>void,save?:Save): string | Row | undefined
  end(exec:Exec,result:Result,generation?:string): Row | undefined
  cancel(reason:string,keepPasses?:boolean): void
  refresh(): {expected:string[];matches:boolean} | undefined
  patch(number?:number): string | undefined
  recheck(hashes:string[],recovery:Recovery,targets?:string[][],cap?:number):Row
}
export interface Single extends Session {
  scope:FileScope
  readonly reuseRequested:boolean
  setReuse(enabled:boolean):void
  setAttribution(enabled:boolean):void
}
export interface Bundle extends Session {scope:BundleScope}
export type Approved = (Single | Bundle) & {guard: Guard; cost:Cost; hostSession:object; modelKey:string}
export interface Model {provider:string; model:string; build?:string; reasoningEffort?:string}
export interface Agent {session:object; model:{current():Model}}
export interface Exec {
  name:string
  agent:Agent
  token?:object|symbol
  host?:unknown
  signal?:AbortSignal
  arguments:{file_path?:unknown;content?:unknown;old_string?:unknown;new_string?:unknown}
}
export interface Result {isError?:boolean; value?:{path?:string}}
export interface Usage {
  inputTokens:number; outputTokens:number; cacheReadTokens?:number; cacheWriteTokens?:number; totalTokens?:number
}
export interface HostEvent {
  type:string
  seq:number
  data:{
    turn:number
    header?:{config?:Model;adapterDefaults?:{reasoningEffort?:string}}
    reason?:{kind:string}
    message?:{source?:Model;content?:{type:string;text?:string}[]}
    usage?:Usage
    stream?:{type:string;chunk?:{type:string;usage?:Usage}}[]
  }
}
export interface Claim {
  agent:Agent
  turn:number
  message:{source?:{kind:string};content:{type:string;text?:string}[]}
}
interface Events {
  'agent/inbox/claimed': [Claim]
  'agent/status': [{agent:Agent;status:string}]
  'agent/disposed': [{agent:Agent}]
  'session/event': [object,HostEvent]
  'tools/execute': [Exec,()=>Promise<unknown>]
  'tools/result': [Exec,Result]
}
export interface Command {agent:Agent;rawInput?:string}
export interface PanelHost {
  sessions:{get(id:string):{id:string}|undefined}
  connection:{fetch:{register(route:{
    path:string;methods:string[];requestBody:'buffered';fetch(request:Request):Promise<Response>
  }):unknown}}
}
export interface Host {
  version?:string
  inject?(services:string[],setup:(scope:PanelHost)=>void):{dispose():void}
  workingDirectory:{get(session:object):string|undefined;host(session:object):unknown}
  on<K extends keyof Events>(event:K,handler:(...args:Events[K])=>unknown):()=>void
  effect(start:()=>()=>void,name:string):void
  commands:{register(command:{
    name:string;definitionId:string;description:string;input:{hint:string};recordInput:boolean
    handler(input:Command):{kind:string;text:string}
  }):()=>void}
  systemPrompt:{
    getSectionOrder(name:string):number
    section(section:{name:string;interpolate:boolean;order:number;text(context:{agent:Agent;modelSelection?:Model}):string}):()=>void
  }
}

export type PolyfillFinding = 'missing-fallback'|'unverified'
export type PolyfillReason = 'unguarded'|'guarded'|'local-binding'|'external-shim'|'initialization'|
  'indirect'|'parse-error'|'unsupported-syntax'|'input-limit'|'incomplete-block'|'analysis-error'
export interface PolyfillDetail {
  reason:PolyfillReason
  block:number
  line:number|null
  column:number|null
}
type StaleInput={worker:string;round:number;pages:number}
export type StaleReport={source:'reply'|'write'|'edit'} & (
  {outcome:'passed'|'unverified'} |
  {outcome:'failed';violations:('open'|'worker'|'round')[];example:{job:StaleInput & {open:boolean};reply:StaleInput}}
)
export type PersistReport=ReturnType<typeof import('./flow.mjs').persistDiagnostic>
export interface PolyfillReport {
  method?:'full'|'reused'
  state:'not-run'|'no-target'|PolyfillFinding
  inputs:number
  details:(PolyfillDetail & {source:'reply'|'write'|'edit';input:number;member?:number})[]
  omitted:number
}
