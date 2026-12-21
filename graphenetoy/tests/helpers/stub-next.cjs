/* eslint-disable @typescript-eslint/no-require-imports */
// Lets server modules load under plain Node: `next/navigation` pulls in React client code that
// can't run with the "react-server" condition, and the tests never navigate.
const Module = require("module");
const original = Module._load;
Module._load = function (request, ...rest) {
  if (request === "next/navigation") {
    return {
      redirect() { throw new Error("redirect"); },
      notFound() { throw new Error("notFound"); },
    };
  }
  return original.call(this, request, ...rest);
};
