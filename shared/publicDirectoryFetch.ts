const publicNames = new Set(["justiceServices:listPublicServices","paralegals:listApprovedParalegals"]);
/** Guest-only recovery for two already-public projections. Never sends credentials. */
export async function fetchPublicDirectory<T>(deploymentUrl: string, name: string, args: Record<string, unknown>, signal: AbortSignal): Promise<T> {
  if (!publicNames.has(name) || (name === "paralegals:listApprovedParalegals" && args.includePrivate !== undefined && args.includePrivate !== false)) throw Error("Private directory recovery is forbidden");
  const url = new URL(deploymentUrl);
  const local = url.protocol === "http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname);
  if ((!local && url.protocol !== "https:") || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw Error("Invalid public directory endpoint");
  url.pathname = "/api/query";
  // Documented public Functions API JSON format. Directory projections contain
  // ordinary JSON fields; they need no private SDK auth or special-value format.
  const response = await fetch(url.toString(),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:name,args,format:"json"}),signal,credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});
  if (!response.ok) throw Error("Public directory unavailable");
  const envelope = await response.json();
  if (envelope?.status !== "success" || !Array.isArray(envelope.value)) throw Error("Public directory unavailable");
  return envelope.value as T;
}
