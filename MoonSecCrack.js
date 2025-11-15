const fs = require('fs');

let data
try {
  data = fs.readFileSync('format.lua', 'utf8');
} catch(err) {
  console.error("The file format.lua is missing");
  process.exit(1);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escape_chars(longStr) {
  longStr = longStr.replace(/\\/g ,"\\\\")
  let result = []
  for (let i = 0; i < longStr.length; i++) {
    let cut = longStr.slice(i, i + 1)
    let byte = longStr.charCodeAt(i)
    let nextChar = longStr.slice(i + 1, i + 2)
    if (byte < 32 || byte > 126) {
      let needsPadding = nextChar.match(/\d/)
      if (needsPadding != null) {
        result.push("\\" + byte.toString().padStart(3, '0'))
      } else {
        result.push("\\" + byte)
      }
    } else {
      result.push(cut)
    }
  }
  return result.join("")
}

// Dumb gpt made this shit below, took 5 hours to get it to generate this:
function unescape_chars(input) {
  let result = '';
  let i = 0;

  while (i < input.length) {
    if (input[i] === '\\') {
      let j = i + 1;
      let numStr = '';

      // Collect up to 3 digits following the backslash
      while (j < input.length && numStr.length < 3 && /\d/.test(input[j])) {
        numStr += input[j];
        j++;
      }

      if (numStr.length > 0) {
        let byte = parseInt(numStr, 10);
        result += String.fromCharCode(byte);
        i = j; // Move past the digits
      } else {
        // If no digits followed the backslash, just add the backslash
        result += '\\';
        i++;
      }
    } else {
      result += input[i];
      i++;
    }
  }

  return result;
}

function translation(param, longStr) {
  let Storage = {};
  let count = param;
  for (let i = 0; i <= 15; i++) {
    let letter = longStr.slice(i, i + 1);
    Storage[letter] = i;
  }
  let MaxLength = longStr.length;
  let t = []
  for (let i = 17; i <= MaxLength; i += 2) {
    let first = longStr.slice(i - 1, i);
    let second = longStr.slice(i, i + 1);

    let byte = (((Storage[first] || 0) * 16) + (Storage[second] || 0) + count) % 256
    let str = String.fromCharCode(byte)
    t.push(str)
    count += param
  }
  return t.join("")
}

let stack = data.match(/local \w+ = \w+_func\(8\)\n\s+(\w+)\[\w+\] = \w+/)[1]
function MoonSec_parse(longStr) {
  let cut = 0;
  function subf(str) {
    cut += str;
    return longStr.slice(cut - str, cut);
  }

  while (true) {
    let stack_1 = subf(1);
    if (stack_1 == "\5") {
      break;
    }
    let byte = subf(1).charCodeAt(0);
    let stack_2 = subf(byte);
    let make;
    if (stack_1 == "\1") {
      make = '"' + stack_2 + '"';
    } else if (stack_1 == "\2") {
      make = Number(stack_2);
    } else if (stack_1 == "\3") {
      make = make != "\0";
    } else if (stack_1 == "\6") {
      make = "ANTI TAMPER: " + stack_2;
    } else if (stack_1 == "\4") {
      make = stack_2;
    } else if (stack_1 == "\0") {
      let stack_3 = subf(subf(1).charCodeAt(0));
      make = stack_2 + "." + stack_3;
    }
    let ref = subf(8);
    data = data.replaceAll(stack + "." + ref, make);
  }
  
}

let first = data.match(/(\w+) = "\\[0-9]\\[0-9].*";/);

let pattern = new RegExp("(\\w+\\()" + escapeRegex(first[1]) + "\\)");
let second = data.match(pattern);

let patternNew = new RegExp(escapeRegex(second[1]) + "\\w+\\([0-9]+,\\s+\".*\"\\)\\);", "g");
let translateStack = data.match(patternNew)[0].match(/^\w+\((\w+)/)[1];

let GetFirst = data.match(patternNew)[0];
let GetSecond = data.match(patternNew)[1];

let GetFirstNumParam = Number(GetFirst.match(/^\w+\(\w+\((\d+)/)[1]);
let GetFirstLongStrParam = GetFirst.match(/^\w+\(\w+\(\d+,\s+"(.*)"/)[1];

let GetSecondNumParam = Number(GetSecond.match(/^\w+\(\w+\((\d+)/)[1]);
let GetSecondLongStrParam = GetSecond.match(/^\w+\(\w+\(\d+,\s+"(.*)"/)[1];

MoonSec_parse(
  unescape_chars(
    first[0].match(/"(.*)"/)[1]
  )
);

MoonSec_parse(
  translation(GetFirstNumParam, GetFirstLongStrParam)
);

MoonSec_parse(
  translation(GetSecondNumParam, GetSecondLongStrParam)
);

// We comment it out after reversing it, or we have to remove
// L_6_[L_33_] = function(L_35_arg0, L_36_arg1)
//   return L_2_arg0(8, nil, L_2_arg0, L_36_arg1, L_35_arg0)
// end
// That's the anti tamper that will stop once we use the functions directly instead of using it from their saved stack which is a clean copy

data = data.replace(second[0], "-- " + second[0]);
data = data.replace(GetFirst, "-- " + second[1] + '"' + escape_chars(translation(GetFirstNumParam, GetFirstLongStrParam)) + '");');
data = data.replace(GetSecond, "-- " + second[1] + '"' + escape_chars(translation(GetSecondNumParam, GetSecondLongStrParam)) + '");');

// Time for us to disable the lua beautifier anti tamper, aka PCALL line checker anti tamper

let luaU = data.match(/\((\w+)\('\\49.\\48'\)\) ~= 1/)[1];
let findString = data.match(/\w+ = \w+\[\w+\]\[\w+_func\((\w+).byte/)[1];
let findUnpack = data.match(/(\w+) = unpack or table.unpack/)[1];
data = data.replaceAll(luaU + "(", "tonumber(");
data = data.replaceAll(findString + ".", "string.");
data = data.replaceAll(findUnpack + "(", "unpack(");
let luaULineTamper = data.match(/return tonumber\(string.match\(string.match\(\({\n\s+pcall\(.*\)\n\s+\}\)\[2\], \w+\), \w+\)\)/)[0];
data = data.replace(luaULineTamper, "return 1");

try {
  fs.writeFileSync('output.lua', data, 'utf8');
  console.log('File saved to output.lua');
} catch (err) {
  console.error('Failed to write file:', err);
}