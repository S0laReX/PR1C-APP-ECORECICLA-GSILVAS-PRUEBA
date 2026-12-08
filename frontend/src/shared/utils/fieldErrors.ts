export function fieldErrorsFromIssues(issues:readonly {path:PropertyKey[];message:string;code:string}[]):Record<string,string[]>{
 const fields=new Map<string,string[]>();
 for(const issue of issues){
  const field=issue.path[0];
  if(typeof field!=='string')continue;
  const messages=fields.get(field)||[];
  messages.push(['invalid_type','invalid_union'].includes(issue.code)?'Completa este campo con un valor válido.':issue.message);
  fields.set(field,messages);
 }
 return Object.fromEntries(fields);
}
