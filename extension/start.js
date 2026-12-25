async function openDesk(){
  const url=chrome.runtime.getURL('desk.html')
  const tab=(await chrome.tabs.query({})).find(t=>t.url===url)
  if(tab) return chrome.tabs.update(tab.id,{active:true})
  return chrome.tabs.create({url})
}
chrome.action.onClicked.addListener(openDesk)
chrome.runtime.onInstalled.addListener(({reason})=>{if(reason==='install')openDesk()})
chrome.runtime.onStartup.addListener(openDesk)
