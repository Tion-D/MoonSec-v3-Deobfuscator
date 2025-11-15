const luamin = require("luamin");
const parser = require('luaparse');
const fs = require('fs');
const lua_VM = require('lua_VM');
const MOON_translator = require('Translator');
const escape_chars = require('escape_chars');
const decompress = require('decompress');
const TableBeautify = require('TableBeautify');
const DecryptConst = require('DecryptConst');
const MoonSecCrack = require('MoonSecCrack');
const Leo_VM = require('Leo_VM');
const gen = require('luacodegen');
const CrackAntiTamper = require('CrackAntiTamper');

function resolve(src, options = {}) {
  let BypassedFeatures = [];
  let Platform = "Other";

  let data = luamin.Beautify(src, {
    RenameVariables: true,
    RenameGlobals: false,
    SolveMath: true,
  })

  var ast = parser.parse(data);
  let walk;
  // Check if row 1 is a returning function
  if (ast.body[1].type === "ReturnStatement") {
    walk = ast.body[1].arguments[0].base.body;
  } else {
    // This is probably moonsec v3 with anti tamper turned on
    console.log("detected anti tamper");
    BypassedFeatures.push("<:lua:1400340966887657482> Anti Tamper");
    let Top_WaterMark = ast.body[0];
    ast = CrackAntiTamper(ast, Top_WaterMark);
    walk = ast.body[1].arguments[0].base.body;
  }
  let VMCall;
  let VMCallClosure;
  let FindDecryptKey;
  let ByteString;

  // Get final element which is a return statement with a function
  VMCall = walk[walk.length -1].arguments[0].base.name;

  // Below we are finding the function that in first row has the ByteString
  for (const token of walk) {
    if (token.type === "FunctionDeclaration"
      && token.identifier.type == "Identifier"
      && token.identifier.name == VMCall
    ) {
      VMCallClosure = token;
      break;
    }
  }

  let If_Tree = MoonSecCrack(ast, VMCall, VMCallClosure);

  let IsConstantEncryptionOn;
  let DecrypterGlobalName;
  if (VMCallClosure) {
    let IsEncrypted = VMCallClosure.body[VMCallClosure.body.length - 3];
    let CheckEncrypted = IsEncrypted.type === "AssignmentStatement" && IsEncrypted.init[0].type === "NilLiteral";
    if (CheckEncrypted) {
      console.log("Constant encryption seems on");
      BypassedFeatures.push("<:lua:1400340966887657482> Constant Protection");
      IsConstantEncryptionOn = CheckEncrypted;
      DecrypterGlobalName = IsEncrypted.variables[0].name;
    }
    let args = VMCallClosure.body[0].init[0].arguments;
    FindDecryptKey = args[0].name;
    ByteString = args[1].raw;
  }

  // Checking for wait() inside pcall to see if this is roblox
  // Looking at pcall
  if (VMCallClosure.body[2].type === "CallStatement"
    && VMCallClosure.body[2].expression.type === "CallExpression"
    && VMCallClosure.body[2].expression.base.type === "Identifier"
    && VMCallClosure.body[2].expression.base.name === "pcall"
    && VMCallClosure.body[2].expression.arguments.length === 1
    && VMCallClosure.body[2].expression.arguments[0].type === "FunctionDeclaration"
    && VMCallClosure.body[2].expression.arguments[0].identifier == null
    && VMCallClosure.body[2].expression.arguments[0].isLocal === false
    && VMCallClosure.body[2].expression.arguments[0].parameters.length === 0
    && VMCallClosure.body[2].expression.arguments[0].body.length === 2 // Assumes wait() and DIP = DIP + 1
    && VMCallClosure.body[2].expression.arguments[0].body[0].type === "CallStatement"
    && VMCallClosure.body[2].expression.arguments[0].body[0].expression.type === "CallExpression"
    && VMCallClosure.body[2].expression.arguments[0].body[0].expression.base.type === "Identifier"
    && VMCallClosure.body[2].expression.arguments[0].body[0].expression.base.name === "wait"
    && VMCallClosure.body[2].expression.arguments[0].body[0].expression.arguments.length === 0
  ) {
    // Change Platform to roblox to indicate this is made for roblox
    Platform = "Roblox";
  }


  let FINDvalue
  for (const token of walk) {
    if (token.type === "LocalStatement"
      && token.variables.length === 1
      && token.variables[0].type === "Identifier"
      && token.variables[0].name === FindDecryptKey
    ) {
      FINDvalue = token;
      break;
    }
  }

  let TheKey;
  if (FINDvalue) {
    TheKey = lua_VM.parse([FINDvalue]);
  }
  let ByteStringCut = ByteString.slice(1, -1);
  let decoded = MOON_translator(TheKey, ByteStringCut);
  let format = escape_chars(decoded);

  let Deserialize_func;
  for (const func of VMCallClosure.body) {
    if (func.type === "FunctionDeclaration"
      && func.body[0].type === "LocalStatement"
      && func.body[0].variables.length === 1
      && func.body[0].init.length === 1
      && func.body[0].init[0].type === "TableConstructorExpression"
    ) {
      Deserialize_func = func;
      break;
    }
  }

  let Deserialize_body = Deserialize_func.body;

  let forloop_token1;
  let forloop_token2;
  let forloop_token3;
  let Chunk_table_store;
  for (const forloop_1 of Deserialize_body) {
    if (forloop_1.type === "ForNumericStatement"
      && forloop_1.variable.type === "Identifier"
      && forloop_1.start.type === "NumericLiteral"
      && forloop_1.start.value === 1
      && forloop_1.end.type === "Identifier"
      && forloop_1.step == null
    ) {
      forloop_token1 = forloop_1;
    }
  }

  for (const forloop_2 of Deserialize_body) {
    if (forloop_2.type === "ForNumericStatement"
      && forloop_2.variable.type === "Identifier"
      && forloop_2.start.type === "NumericLiteral"
      && forloop_2.start.value === 1
      && forloop_2.end.type === "CallExpression"
      && forloop_2.step == null
      && forloop_2.body[0].type === "AssignmentStatement"
    ) {
      forloop_token2 = forloop_2;
    }
  }

  for (const forloop_3 of Deserialize_body) {
    if (forloop_3.type === "ForNumericStatement"
      && forloop_3.variable.type === "Identifier"
      && forloop_3.start.type === "NumericLiteral"
      && forloop_3.start.value === 1
      && forloop_3.end.type === "CallExpression"
      && forloop_3.step == null
      && forloop_3.body[0].type === "LocalStatement"
    ) {
      forloop_token3 = forloop_3;
    }
  }

  for (const Chunk_table of Deserialize_body) {
    if (Chunk_table.type === "AssignmentStatement"
      && Chunk_table.variables[0].type === "IndexExpression"
      && Chunk_table.variables[0].index.value === 3
    ) {
      Chunk_table_store = Chunk_table;
    }
  }

  let op_body_1 = forloop_token1.body;
  let op_if_body_1;
  for (const token of op_body_1) {
    if (token.type === "IfStatement") {
      op_if_body_1 = token;
    }
  }

  let op_main = op_if_body_1.clauses;
  let op_1 = op_main[0].condition.right.value;
  let op_2 = op_main[1].condition.right.value;
  // Check if CS:GO is enabled, if it is, this section would be
  // elseif (client and Mask == 3) then
  //  Cons = gString();
	// end

	// Instead of

	// elseif (Mask == 3) then
	//   Cons = gString();
  // end
  let op_3;
  if (
    op_main[2].condition.type === "BinaryExpression"
    && op_main[2].condition.operator === "=="
    && op_main[2].condition.left.type === "Identifier"
    && op_main[2].condition.right.type === "NumericLiteral"
  ) {
    op_3 = op_main[2].condition.right.value;
  } else if (
    op_main[2].condition.type === "LogicalExpression"
    && op_main[2].condition.operator === "and"
    && op_main[2].condition.left.type === "Identifier"
    && op_main[2].condition.left.name === "client"
    && op_main[2].condition.right.type === "BinaryExpression"
    && op_main[2].condition.right.operator === "=="
    && op_main[2].condition.right.left.type === "Identifier"
    && op_main[2].condition.right.right.type === "NumericLiteral"
  ) {
    // CS:GO Detected
    Platform = "CS:GO";
    op_3 = op_main[2].condition.right.right.value;
  }

  if (options.debug === true) {
    try {
      fs.writeFileSync('FILE_MAIN/CORE.lua', format, 'utf8');
      console.log('ByteString saved to FILE_MAIN/CORE.lua');
    } catch (err) {
      console.error('Failed to write file:', err);
    }
  }

  decompress.AssignByteString(format);
  decompress.Chunk_Main(op_1, op_2, op_3);

  let ControlFlow_table = [];
  for (const find_location of Deserialize_body) {
    if (find_location === forloop_token2) {
      console.log("forloop_token2 located");
      ControlFlow_table.push(2);
    }
    if (find_location === forloop_token3) {
      console.log("forloop_token3 located");
      ControlFlow_table.push(3);
    }
    if (find_location === Chunk_table_store) {
      console.log("Chuck_table located");
      ControlFlow_table.push(1);
    }
  }

  decompress.ControlFlow(ControlFlow_table[0], ControlFlow_table[1], ControlFlow_table[2]);

  let decompressed_table = decompress.GetChunk();
  let paint;
  if (!options.leo_VM && !IsConstantEncryptionOn) {
    paint = Leo_VM(If_Tree, decompressed_table);
  }
  if (options.debug === true) {
    try {
      // This line below is for debugging, and will be removed in the future
      fs.writeFileSync('FILE_MAIN/JS_DUMP.json', Buffer.from(JSON.stringify(decompressed_table)).toString('base64'));
      fs.writeFileSync('FILE_MAIN/TREE_DUMP.lua', gen(parser.ast.chunk(If_Tree)));
      fs.writeFileSync('FILE_MAIN/filedump.lua', paint || TableBeautify(decompressed_table), 'utf8');
      console.log('dump saved to FILE_MAIN/filedump.lua');
    } catch (err) {
      console.error('Failed to write file:', err);
    }
  }

  let GetDecrypterBody;
  if (IsConstantEncryptionOn === true) {
    ast.body[1].arguments[0].base.body.forEach(find => {
      if (find.type === "AssignmentStatement"
        && find.variables[0].name === DecrypterGlobalName
      ) {
        GetDecrypterBody = find;
      }
    })
  }

  let CountUntilDecrypterPos = 0;
  if (IsConstantEncryptionOn === true) {
    for (const find of ast.body[1].arguments[0].base.body) {
      CountUntilDecrypterPos += 1;
      if (find === GetDecrypterBody) {
        break;
      }
    }
  }

  let GetBelowDecrypterName;
  if (IsConstantEncryptionOn === true) {
    let GetBelowDecrypter = ast.body[1].arguments[0].base.body[CountUntilDecrypterPos];
    if (GetBelowDecrypter.type === "AssignmentStatement"
      && GetBelowDecrypter.init[0].type === "TableConstructorExpression"
    ) {
      GetBelowDecrypterName = GetBelowDecrypter.variables[0].name;
    }
  }

  let decompressed_tableClone;
  if (GetDecrypterBody) {
    decompressed_tableClone = structuredClone(decompressed_table);
    let WrapDecrypter = parser.ast.localStatement
    (
      [
        parser.ast.identifier("L_15_")
      ], GetDecrypterBody.init[0].body[0].expression.arguments
    );
    let TheDecryptionKey = lua_VM.parse([WrapDecrypter]);
    for (const key in decompressed_tableClone[0]) {
      if (decompressed_tableClone[0].hasOwnProperty(key)) {
        let locateSign = decompressed_tableClone[0][key];
        if (typeof(locateSign[2]) === "string") {
          let word = DecryptConst(TheDecryptionKey, locateSign[2].substring(1));
          if (word === GetBelowDecrypterName) {
           SignOfCipherConst = locateSign[2].charCodeAt(0);
           break;
          }
        }
      }
    }

    function replaceThirdAndFourth(obj) {
      if (Array.isArray(obj)) {
        if (typeof(obj[2]) === "string"
          && obj[2].charCodeAt(0) === SignOfCipherConst
        ) {
          obj[2] = DecryptConst(TheDecryptionKey, obj[2].substring(1));
        }
        if (typeof(obj[3]) === "string"
          && obj[3].charCodeAt(0) === SignOfCipherConst
        ) {
          obj[3] = DecryptConst(TheDecryptionKey, obj[3].substring(1));
        }
        obj.forEach(item => replaceThirdAndFourth(item));
      } else if (typeof obj === 'object' && obj !== null) {
        for (const key in obj) {
          if (obj.hasOwnProperty(key)) {
            replaceThirdAndFourth(obj[key]);
          }
        }
      }
    }

    replaceThirdAndFourth(decompressed_tableClone);

    let paintDecrypted;
    if (!options.leo_VM) {
      paintDecrypted = Leo_VM(If_Tree, decompressed_tableClone);
      paint = paintDecrypted;
    }

    if (options.debug === true) {
      if (!options.leo_VM) {
        // Below this is for that other debug script using leo vm
        // Will probably be removed soon
        fs.writeFileSync('FILE_MAIN/EXPERIMENTAL_feature.json', Buffer.from(JSON.stringify(decompressed_tableClone)).toString('base64'));
        fs.writeFileSync('FILE_MAIN/EXPERIMENTAL_feature_see.lua', paintDecrypted, "utf-8");
      }
    }
  }

  if (options.debug === true) {
    try {
      if (!options.leo_VM) {
        fs.writeFileSync("FILE_MAIN/EnumDumpTesting.lua", paint);
      }
    } catch {
      console.log("Unable to write to FILE_MAIN/EnumDumpTesting.lua");
    }
  }
  return {paint, BypassedFeatures, Platform};
}

module.exports = resolve;