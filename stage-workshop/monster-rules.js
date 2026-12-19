// Shared combat values for the game and stage workshop.
import { extraMonsters } from "../extra-monsters.js";
import { powerOf } from "../game-catalog.js";

const RARITY = {lion:1,gorilla:1,croc:2,hippo:2,eagle:2,elephant:2,polarbear:3,shark:3,triceratops:3,unicorn:3,trex:4,phoenix:4,cerberus:4,seiryu:5,firedrake:5,ouryu:5,rhino:1,peruda:1,illuyankashu:1,shin:2,fernigesh:3,vritra:4,kuzuryu:3,leviathan:2,mofumaru:5};
const ELEM = {lion:"choki",gorilla:"gu",croc:"choki",hippo:"pa",eagle:"choki",elephant:"gu",polarbear:"pa",shark:"choki",triceratops:"gu",unicorn:"pa",trex:"choki",phoenix:"pa",cerberus:"gu",seiryu:"pa",firedrake:"choki",ouryu:"gu",rhino:"pa",peruda:"gu",illuyankashu:"pa",shin:"pa",fernigesh:"gu",vritra:"choki",kuzuryu:"choki",leviathan:"gu",mofumaru:"pa"};
for (const { id, rank, element } of extraMonsters) {
  RARITY[id] = rank;
  ELEM[id] = element;
}
const ELEM_LABEL = {gu:"✊ グー",choki:"✌️ チョキ",pa:"✋ パー"};
const RARE_ATK = [0,20,27,36,49,66];
const RARE_HP  = [0,120,158,209,276,364];
const ENEMY_BY_STAGE = [
    "lion","gorilla","croc","hippo","gorilla","croc","hippo","eagle","croc","elephant",
    "hippo","eagle","elephant","polarbear","shark","elephant","polarbear","shark","eagle","triceratops",
    "polarbear","shark","triceratops","unicorn","trex","triceratops","unicorn","shark","unicorn","trex",
    "unicorn","trex","phoenix","cerberus","trex","phoenix","cerberus","seiryu","trex","cerberus",
    "cerberus","seiryu","firedrake","seiryu","firedrake","cerberus","seiryu","firedrake","seiryu","ouryu",
    "watanabe","kotaro","orion","benkei","sasuke","perseus","lubu","achilles","arthur","heracles",
    "polarbear","snowermine","mammoth","griffin","seiryu","lamplotter","kuzuryu","thunderbird","typhon","zeus",
    "centaur","shark","roc","eagle","peruda","griffin","orion","achilles","lancelot","wukong",
    "rhino","tarasque","troll","golem","fernigesh","utahraptor","triceratops","minotaur","manticore","guanyu",
    "basilisk","cometjerboa","kotaro","sasuke","lancelot","seimei","cerberus","typhon","chimera","arthur"
  ];
function elemOf(mon){ return ELEM[mon.id] || "gu"; }
function atkOf(mon){ return RARE_ATK[RARITY[mon.id]||1] + Math.round(powerOf(mon) * 0.01); }
function hpOf(mon){ return RARE_HP[RARITY[mon.id]||1] + Math.round(powerOf(mon) * 0.1); }
export { RARITY, ENEMY_BY_STAGE, ELEM_LABEL, elemOf, atkOf, hpOf };
