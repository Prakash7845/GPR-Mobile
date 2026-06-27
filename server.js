const http = require('http');
const fs = require('fs');
const path = require('path');
const escpos = require('escpos');
const escposNetwork = require('escpos-network');

escpos.USB = require('escpos-usb');
escpos.Network = escposNetwork;

const port = process.argv[2] || process.env.PORT || 3000;
const publicDir = path.join(__dirname);
const printerHost = process.env.PRINTER_HOST;
const printerPort = Number(process.env.PRINTER_PORT || 9100);

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function printReceipt(receiptData, callback) {
  if (!printerHost) {
    callback(new Error('Set PRINTER_HOST to your printer IP address before printing.'));
    return;
  }

  const device = new escpos.Network(printerHost, printerPort);
  const printer = new escpos.Printer(device);

  device.open((err) => {
    if (err) {
      callback(err);
      return;
    }

    try {
      printer
        .align('ct')
        .style('bu')
        .size(1, 1)
        .text('ORDER RECEIPT')
        .text('----------------')
        .align('lt')
        .size(1, 1);

      receiptData.items.forEach((item) => {
        const rowTotal = item.price * item.quantity;
        printer.text(`${item.name}`);
        printer.text(`Qty: ${item.quantity}   Total: ₹${rowTotal}`);
      });

      printer
        .text('----------------')
        .align('rt')
        .text(`Grand Total: ₹${receiptData.total}`)
        .feed(2)
        .cut()
        .close();

      callback(null);
    } catch (error) {
      callback(error);
    }
  });
}

const server = http.createServer((req, res) => {
  const base = `http://${req.headers.host || 'localhost'}`;
  const parsedUrl = new URL(req.url, base);
  let pathname = parsedUrl.pathname;

  if (pathname === '/print' && req.method === 'POST') {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk;
    });

    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        printReceipt(data, (err) => {
          if (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: err.message }));
            return;
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, message: 'Receipt sent to printer.' }));
        });
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Invalid JSON payload.' }));
      }
    });
    return;
  }

  if (pathname === '/') {
    pathname = '/index.html';
  }

  const filePath = path.join(publicDir, pathname);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    let contentType = mimeTypes[ext] || 'application/octet-stream';
    if (contentType.startsWith('text/') || contentType === 'application/javascript') {
      contentType += '; charset=utf-8';
    }

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Try another port, for example: node server.js 3001`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});
