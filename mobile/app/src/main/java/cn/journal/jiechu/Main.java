package cn.journal.jiechu;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.util.AtomicFile;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import java.io.*;
import java.util.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
public class Main extends BridgeActivity{
 private android.widget.Button gate;
 private long pausedAt=-1;
 private boolean locked,prompting;
 private SharedPreferences prefs(){return getSharedPreferences("privacy",MODE_PRIVATE);}
 private boolean enabled(){return prefs().getBoolean("enabled",false);}
 private int delay(){return prefs().getInt("delay",60);}
 private void protect(){
  if(Build.VERSION.SDK_INT>=33)setRecentsScreenshotEnabled(false);
  else getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
 }
 private void showGate(boolean hide){
  if(gate==null)return;
  gate.setVisibility(hide?View.VISIBLE:View.GONE);
  bridge.getWebView().setVisibility(hide?View.INVISIBLE:View.VISIBLE);
 }
 private void verify(PluginCall call){
  if(Build.VERSION.SDK_INT<30||prompting){
   if(call!=null)call.reject("暂时无法验证");return;
  }
  int bio=android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG;
  if(call!=null&&call.getBoolean("enabled",false)&&getSystemService(android.hardware.biometrics.BiometricManager.class).canAuthenticate(bio)!=0){
   call.reject("请先在系统设置录入指纹");return;
  }
  prompting=true;
  new android.hardware.biometrics.BiometricPrompt.Builder(this).setTitle("验证身份 · 放贷管家")
   .setAllowedAuthenticators(bio|android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
   .build().authenticate(new CancellationSignal(),getMainExecutor(),new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
    public void onAuthenticationError(int code,CharSequence message){
     prompting=false;if(call!=null)call.reject(message.toString());
    }
    public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult result){
     prompting=false;
     if(call!=null){
      boolean ok=prefs().edit().putBoolean("enabled",call.getBoolean("enabled",false)).putInt("delay",call.getInt("delay",60)).commit();
      if(ok)call.resolve();else call.reject("设置未保存");
     }
     locked=false;pausedAt=-1;showGate(false);
    }
   });
 }
 @Override public void onPause(){
  if(enabled()&&!prompting){pausedAt=SystemClock.elapsedRealtime();showGate(true);}
  super.onPause();
 }
 @Override public void onResume(){
  super.onResume();
  if(!enabled()||prompting)return;
  if(pausedAt>=0&&SystemClock.elapsedRealtime()-pausedAt>=delay()*1000L)locked=true;
  pausedAt=-1;showGate(locked);if(locked)verify(null);
 }
 @Override protected void onCreate(Bundle b){
  registerPlugin(Journal.class);
  super.onCreate(b);
  protect();
  gate=new android.widget.Button(this);
  gate.setText("点击解锁放贷管家");gate.setBackgroundColor(0xffffffff);
  gate.setOnClickListener(v->verify(null));
  addContentView(gate,new android.view.ViewGroup.LayoutParams(-1,-1));
  locked=enabled();showGate(locked);
  if(Build.VERSION.SDK_INT>=30)fitDisplay();
  else {
   getWindow().setStatusBarColor(0xffffffff);getWindow().setNavigationBarColor(0xffffffff);
   getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  }
 }
 // Keep the WebView full bleed even on versions that lack CSS safe-area support.
 // Android resizes it for the IME. The shared layout handles the other insets once.
 @android.annotation.TargetApi(30)
 private void fitDisplay(){
  var window=getWindow();
  window.setDecorFitsSystemWindows(false);
  var attrs=window.getAttributes();
  attrs.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
  window.setAttributes(attrs);
  window.setStatusBarColor(0);window.setNavigationBarColor(0);
  window.setNavigationBarContrastEnforced(false);
  int light=android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
           |android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
  window.getInsetsController().setSystemBarsAppearance(light,light);
  View content=findViewById(android.R.id.content);
  content.setBackgroundColor(0xffffffff);
  bridge.addWebViewListener(new WebViewListener(){
   @Override public void onPageLoaded(android.webkit.WebView view){content.requestApplyInsets();}
  });
  content.setOnApplyWindowInsetsListener((view,insets)->{
   var safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
   int keyboard=insets.getInsets(WindowInsets.Type.ime()).bottom;
   view.setPadding(0,0,0,keyboard);
   float density=getResources().getDisplayMetrics().density;
   String css="--safe-top:"+safe.top/density+"px;--safe-right:"+safe.right/density+
     "px;--safe-bottom:"+Math.max(0,safe.bottom-keyboard)/density+"px;--safe-left:"+safe.left/density+"px";
   bridge.getWebView().evaluateJavascript("(()=>{const el=document.documentElement;if(!el)return;"+
     "for(const pair of '"+css+"'.split(';'))el.style.setProperty(...pair.split(':'))})()",null);
   return WindowInsets.CONSUMED;
  });
  content.requestApplyInsets();
 }
 @Override public void onBackPressed(){
  if(locked){moveTaskToBack(true);return;}
  bridge.getWebView().evaluateJavascript("window.journalBack?.() === true",result->{if(!"true".equals(result))moveTaskToBack(true);});
 }
 @CapacitorPlugin(name="Journal")
 public static class Journal extends Plugin{
  @PluginMethod public void privacy(PluginCall c){
   Main m=(Main)getActivity();JSObject o=new JSObject();o.put("enabled",m.enabled());o.put("delay",m.delay());c.resolve(o);
  }
  @PluginMethod public void lock(PluginCall c){
   Main m=(Main)getActivity();m.runOnUiThread(()->m.verify(c));
  }
  private File dir(){return getContext().getFilesDir();}
  private void backup(byte[] bytes)throws Exception{
   AtomicFile dest=new AtomicFile(new File(dir(),"personal-before-"+System.currentTimeMillis()));
   FileOutputStream stream=dest.startWrite();
   try{stream.write(bytes);dest.finishWrite(stream);}catch(Exception e){dest.failWrite(stream);throw e;}
   if(!Arrays.equals(bytes,Book.read(dest.openRead())))throw new IOException();
  }
  @PluginMethod public void copies(PluginCall c){
   JSArray ids=new JSArray();String[] files=dir().list();
   if(files!=null)for(String f:files)if(f.matches("personal-before-[0-9]+"))ids.put(f);
   JSObject o=new JSObject();o.put("ids",ids);c.resolve(o);
  }
  @PluginMethod public void copy(PluginCall c){
   try{
    String id=c.getString("id");if(!id.matches("personal-before-[0-9]+"))throw new IOException();
    JSObject o=new JSObject();o.put("text",new String(Book.read(new AtomicFile(new File(dir(),id)).openRead()),"UTF-8"));c.resolve(o);
   }catch(Exception e){c.reject("副本读取失败");}
  }
  AtomicFile file(){return new AtomicFile(new File(getContext().getFilesDir(),"journal-v1"));}
  @PluginMethod public void loadBook(PluginCall c){
   try{AtomicFile f=file();String text;
    try{text=new String(Book.read(f.openRead()),"UTF-8");}catch(FileNotFoundException e){if(f.getBaseFile().exists()||new File(f.getBaseFile()+".bak").exists())throw e;text=new Book().encode();}
    int format=Book.decode(text).format;
    if(f.getBaseFile().exists()&&format==1&&!getContext().getSharedPreferences("migration",0).getBoolean("copied",false)){
     backup(text.getBytes("UTF-8"));
     getContext().getSharedPreferences("migration",0).edit().putBoolean("copied",true).commit();
    }
    JSObject obj=new JSObject();obj.put("text",text);c.resolve(obj);
   }catch(Exception e){c.reject("账本读取失败");}
  }
  @PluginMethod public void saveBook(PluginCall c){
   try{AtomicFile f=file();String text=c.getString("text");int format=Book.decode(text).format;byte[] a=text.getBytes("UTF-8");Book.check(a.length<=Book.LIMIT,"账本过大");
    if(f.getBaseFile().exists()){
     byte[] old=Book.read(f.openRead());
     int previous=Book.formatOf(new org.json.JSONObject(new String(old,"UTF-8")));
     if(c.getBoolean("snapshot",false)||previous<format)backup(old);
    }
    FileOutputStream o=f.startWrite();try{o.write(a);f.finishWrite(o);}catch(Exception e){f.failWrite(o);throw e;}
    if(!Arrays.equals(a,Book.read(f.openRead())))throw new IOException();c.resolve();
   }catch(Exception e){c.reject("保存失败，请检查可用空间");}
  }
  @PluginMethod public void exportBook(PluginCall c){
   Uri u=null;ContentResolver r=getContext().getContentResolver();
   try{byte[] plain;try{plain=Book.read(file().openRead());}catch(FileNotFoundException e){if(file().getBaseFile().exists())throw e;plain=new Book().encode().getBytes("UTF-8");}byte[] data=Book.crypt(true,plain,c.getString("password"));
    ContentValues v=new ContentValues();v.put("_display_name","Jiechu-"+LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"))+".jcb");
    v.put("mime_type","application/octet-stream");v.put("relative_path","Download/Jiechu/");v.put("is_pending",1);
    u=r.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI,v);
    try(OutputStream out=r.openOutputStream(u,"w")){out.write(data);}
    if(!Arrays.equals(data,Book.read(r.openInputStream(u))))throw new IOException();
    v.clear();v.put("is_pending",0);if(r.update(u,v,null,null)!=1)throw new IOException();c.resolve();
   }catch(Exception e){if(u!=null)r.delete(u,null,null);c.reject("导出失败");}
  }
 }
}
