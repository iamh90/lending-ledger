package cn.journal.jiechu;
import java.util.*;
import java.time.*;
import java.time.format.*;
import java.math.*;
import java.util.regex.*;
import java.io.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import java.security.SecureRandom;
import org.json.*;

class Book {
 static final String[] TYPES={"经营贷","消费贷","私人借款"};
 static final int LIMIT=64000000;
 static void check(boolean ok,String msg){if(!ok)throw new IllegalArgumentException(msg);}
 static String id(){return UUID.randomUUID().toString();}
 static long cents(String raw){
  String x=raw.trim().replaceAll("[元￥¥ ]","").toLowerCase(Locale.ROOT);
  int scale=x.matches(".*[万w]$")?4:x.matches(".*[千k]$")?3:0;
  if(scale>0)x=x.substring(0,x.length()-1);
  check(x.matches("(?:\\d+|\\d{1,3}(?:,\\d{3})+)(?:\\.\\d+)?"),"请核对金额");
  try{long v=new BigDecimal(x.replace(",","")).movePointRight(2+scale).longValueExact();check(v<=999999999999L,"金额过大");return v;}catch(ArithmeticException ex){throw new IllegalArgumentException("金额最多精确到分");}
 }
 static String num(long n){return BigDecimal.valueOf(n,2).stripTrailingZeros().toPlainString();}
 static String money(long n){return String.format(Locale.US,"%,.2f",BigDecimal.valueOf(n,2)).replaceFirst("\\.00$","");}
 static String day(String s){if(s.isEmpty())return "未约定";return s.substring(s.startsWith(""+LocalDate.now().getYear())?5:2).replace('-','/');}
 static class Source {
  String name="",state="未归还";long amount;
  Source(){}
  Source(JSONObject j)throws Exception{name=j.getString("name");state=j.getString("state");amount=j.getLong("amount");}
  JSONObject json()throws Exception{return new JSONObject().put("name",name).put("amount",amount).put("state",state);}
 }
 static class Pay{
  String date=LocalDate.now().toString(),note="",kind="未区分";long amount,principal;
  Pay(){}
  Pay(JSONObject j)throws Exception{date=j.getString("date");note=j.getString("note");kind=j.getString("kind");amount=j.getLong("amount");principal=j.getLong("principal");}
  JSONObject json()throws Exception{return new JSONObject().put("date",date).put("note",note).put("kind",kind).put("amount",amount).put("principal",principal);}
 }
 static class Loan {
  String key=id(),name="",type=TYPES[0],date=LocalDate.now().toString(),due="",note="",rate="",plan="灵活",closed="";
  boolean trash;long amount,total=-1;
  ArrayList<Source> sources=new ArrayList<>(); ArrayList<Pay> pays=new ArrayList<>();
  Loan(){}
  Loan(JSONObject j)throws Exception{
   key=j.getString("key");name=j.getString("name");type=j.getString("type");date=j.getString("date");due=j.getString("due");closed=j.getString("closed");trash=j.getBoolean("trash");note=j.getString("note");rate=j.getString("rate");plan=j.getString("plan");amount=j.getLong("amount");total=j.getLong("total");
   JSONArray a=j.getJSONArray("sources");for(int i=0;i<a.length();i++)sources.add(new Source(a.getJSONObject(i)));
   a=j.getJSONArray("pays");for(int i=0;i<a.length();i++)pays.add(new Pay(a.getJSONObject(i)));
  }
  JSONObject json()throws Exception{
   JSONArray a=new JSONArray(),b=new JSONArray();for(Source s:sources)a.put(s.json());for(Pay p:pays)b.put(p.json());
   return new JSONObject().put("key",key).put("name",name).put("type",type).put("date",date).put("due",due).put("closed",closed).put("trash",trash).put("note",note).put("rate",rate).put("plan",plan).put("amount",amount).put("total",total).put("sources",a).put("pays",b);
  }
  Loan copy(){try{return new Loan(json());}catch(Exception e){throw new IllegalStateException(e);}}
  long paid(){long n=0;for(Pay p:pays)n=Math.addExact(n,p.amount);return n;}
  boolean done(){return !closed.isEmpty()||total>0&&paid()>=total;}
  long left(){return done()?0:total<0?-1:total-paid();}
  String last(){String d=date;for(Pay p:pays)if(p.date.compareTo(d)>0)d=p.date;return d;}
  boolean late(){return !done()&&!due.isEmpty()&&due.compareTo(LocalDate.now().toString())<0;}
  String from(){StringJoiner j=new StringJoiner("、");for(Source s:sources)j.add(s.name);return j.toString();}
  void validate(){
   check(!name.trim().isEmpty()&&!type.trim().isEmpty(),"请填写借款人和借款类型");
   check(amount>0&&amount<=999999999999L&&(total==-1||total>0&&total<=999999999999L),"请核对出借本金和应还总额");
   LocalDate start=LocalDate.parse(date);check(!start.isAfter(LocalDate.now()),"出借日期不能晚于今天");
   if(!due.isEmpty())check(!LocalDate.parse(due).isBefore(start),"到期日期不能早于出借日期");
   if(!closed.isEmpty())check(!LocalDate.parse(closed).isBefore(LocalDate.parse(last()))&&!LocalDate.parse(closed).isAfter(LocalDate.now()),"请先撤销结清或核对日期");
   long sum=0; for(Source s:sources){check(!s.name.isEmpty()&&s.amount>0,"请填写每项来源和金额");sum=Math.addExact(sum,s.amount);}
   check(sources.isEmpty()||sum==amount,"来源金额合计须等于出借本金");
   long principal=0;
   for(Pay p:pays){LocalDate dt=LocalDate.parse(p.date);check(!dt.isBefore(start)&&!dt.isAfter(LocalDate.now()),"到账日期须在出借日期和今天之间");check(p.amount>0&&p.amount<=999999999999L&&p.principal>=0&&p.principal<=p.amount,"请核对到账金额");principal+=p.principal;}
   check(principal<=amount,"已分配的本金超过出借本金");
  }
 }
 ArrayList<Loan> loans=new ArrayList<>();
 int format=1;
 String encode()throws Exception{
  // The bridge validates common fields only. Never re-encode extended books as v1.
  check(format==1,"新版账本须保留完整原文");
  JSONArray a=new JSONArray();for(Loan l:loans){l.validate();a.put(l.json());}
  String s=new JSONObject().put("format",1).put("loans",a).toString();check(s.getBytes("UTF-8").length<=LIMIT,"账本过大，未保存");return s;
 }
 static int formatOf(JSONObject j)throws Exception{
  int format=j.getInt("format");check(format>=1&&format<=4,"版本不兼容");return format;
 }
 static Book decode(String data)throws Exception{
  JSONObject j=new JSONObject(data);Book b=new Book();b.format=formatOf(j);JSONArray a=j.getJSONArray("loans");Set<String> ids=new HashSet<>();
  for(int i=0;i<a.length();i++){Loan l=new Loan(a.getJSONObject(i));l.validate();check(ids.add(l.key),"重复记录");b.loans.add(l);}return b;
 }
 static byte[] read(InputStream in)throws Exception{
  try(InputStream f=in;ByteArrayOutputStream o=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=f.read(b))!=-1){check(o.size()+n<=LIMIT+128,"文件过大");o.write(b,0,n);}return o.toByteArray();}
 }
 static byte[] crypt(boolean seal,byte[] data,String pass)throws Exception{
  byte[] salt=new byte[16],iv=new byte[12];ByteArrayOutputStream out=new ByteArrayOutputStream();
  if(seal){SecureRandom rng=new SecureRandom();rng.nextBytes(salt);rng.nextBytes(iv);out.write("JC01".getBytes("UTF-8"));out.write(salt);out.write(iv);}
  else{check(data.length>=48&&new String(data,0,4,"UTF-8").equals("JC01"),"备份格式不符");System.arraycopy(data,4,salt,0,16);System.arraycopy(data,20,iv,0,12);}
  PBEKeySpec spec=new PBEKeySpec(pass.toCharArray(),salt,210000,256);
  byte[] key=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();spec.clearPassword();
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(seal?Cipher.ENCRYPT_MODE:Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));
  out.write(c.doFinal(data,seal?0:32,data.length-(seal?0:32)));Arrays.fill(key,(byte)0);return out.toByteArray();
 }
}
