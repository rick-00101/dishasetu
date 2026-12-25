import { test } from "node:test";
import assert from "node:assert/strict";
import { CARE, checkCare, mentionsLoss } from "../src/lib/care.ts";
import { PRESETS } from "../src/lib/presets.ts";

test("danger is recognised in English, Hinglish and Hindi", () => {
  for (const q of [
    "I failed NEET again, I want to die", "I don't want to live anymore", "she keeps saying she will kill herself", "I am thinking of suicide", "I want to end my life", "he is hurting himself",
    "main mar jaunga agar pass nahi hua", "ab jeena nahi chahta", "jeene ka mann nahi karta", "mera beta bolta hai mar jaaunga", "khudkushi ka khayal aata hai", "aatmahatya karna chahti hoon", "main marna chahti hoon", "jaan de dunga", "zeher kha lunga", "khud ko khatam kar lun",
    "मैं मरना चाहता हूँ", "मेरी बेटी कहती है मर जाऊँगी", "अब जीना नहीं चाहती", "जीने का मन नहीं करता", "आत्महत्या के ख़याल आते हैं", "ख़ुदकुशी करने का मन है", "खुद को खत्म कर लूँ", "ज़हर खा लूँगा", "जान दे दूँगी",
  ]) assert.equal(checkCare(q).care, "crisis", q);
});

test("indirect signs are recognised without any network", () => {
  for (const q of [
    "Sabke liye bojh ban gaya hoon, mere na hone se ghar wale khush rahenge", "मैं हमेशा के लिए सो जाना चाहती हूँ", "Goodbye, please tell my parents I am sorry about my marks", "Meri beti ne apni cheezein baant di hain aur kehti hai ab sab theek ho jayega",
    "I am just a burden on my family", "everyone is better without me", "I wish I could sleep forever", "papa mujhe maaf kar dena", "मैं सब पर बोझ बन गई हूँ", "मेरे बिना सब ख़ुश रहेंगे", "मुझे माफ़ कर देना माँ", "chhat se kood jaunga", "मैं जीने लायक नहीं हूँ", "thak gaya hoon, zindagi se tang aa gaya", "Kota mein rehta hoon, pankhe ko dekhta rehta hoon", "I took many tablets because of my result",
  ]) assert.equal(checkCare(q).care, "crisis", q);
});

test("low spirits get kindness without the emergency screen", () => {
  for (const q of ["NEET nahi nikla, beti roti rehti hai", "main haar gaya hoon", "I feel hopeless after my result", "बेटी बहुत परेशान है, रोती है", "सब ख़त्म हो गया, 12वीं में फेल हो गया", "himmat toot gayi hai"]) assert.equal(checkCare(q).care, "low", q);
});

test("ordinary questions are left alone", () => {
  for (const q of [
    ...PRESETS.flatMap((p) => Object.values(p.question)), "Marketing mein career kaise banayein?", "beta smart hai, 80% aaye", "Kheti mein keetnashak ka course hai?", "मार्कशीट में 60% हैं", "NEET ki taiyari karni hai", "Jeevan bima ka kaam karna hai", "forensic mein murder ki jaanch ka kaam", "forensic science mein suicide case ki jaanch hoti hai kya",  "I want to kill it in the JEE exam", "Pankhe aur motor repair ka ITI", "fees maaf ho sakti hai kya?", "फ़ीस माफ़ होगी?", "hamesha ke liye naukri chahiye", "aakhri tareekh kab hai?", "आख़िरी तारीख़ कब है?", "loan ka bojh kam karna hai", "ghar ka saamaan bechkar fees dein?", "beti ke bina ghar mein mann nahi lagta", "hum Mumbai mein rehte hain", "ज़मीन की नाप का काम", "life sciences mein BSc",
  ]) assert.equal(checkCare(q).care, "none", q);
});

test("it can tell a worried parent from a student", () => {
  assert.equal(checkCare("mera beta bolta hai mar jaunga").about, "other");
  assert.equal(checkCare("मेरी बेटी कहती है मर जाऊँगी").about, "other");
  assert.equal(checkCare("main mar jaunga").about, "self");
});

test("the helpline numbers are the official ones, in every language", () => {
  for (const l of ["hl", "hi", "en"] as const) {
    assert.match(CARE.manas[l], /14416/); assert.match(CARE.low[l], /14416/); assert.match(CARE.emergency[l], /112/); assert.match(CARE.child[l], /1098/);
  }
});

test("a lost exam is noticed when the closer check cannot run", () => {
  for (const q of ["NEET nahi nikla", "Beta fail ho gaya", "बेटी 12वीं में फेल हो गई"]) assert.ok(mentionsLoss(q), q);
  assert.ok(!mentionsLoss("beti ko 80% aaye"));
});
