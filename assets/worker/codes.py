"""Issue codes for the marketplace, or restore, revoke, or reissue an existing purchase."""
import argparse
import getpass
import json
import os
import urllib.request
from urllib.parse import urlparse
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZIP_DEFLATED

def workbook(path, codes):
    parts = {
        '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
        '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Codes" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    }
    rows=''.join(f'<row r="{n}"><c r="A{n}" t="inlineStr"><is><t>{escape(code)}</t></is></c></row>' for n,code in enumerate(['Код',*codes],1))
    parts['xl/worksheets/sheet1.xml']='<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows+'</sheetData></worksheet>'
    with ZipFile(path,'x',ZIP_DEFLATED) as out:
        for name,value in parts.items():
            out.writestr(name,value)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('origin')
    mode=parser.add_subparsers(dest='operation',required=True)
    issue=mode.add_parser('issue')
    issue.add_argument('count',type=int,choices=range(1,101),metavar='N')
    issue.add_argument('output')
    for operation in ['revoke','reissue','restore']:
        mode.add_parser(operation)
    args=parser.parse_args()
    url=urlparse(args.origin)
    if url.scheme!='https' or not url.netloc or url.path not in ('','/') or url.username or url.password or url.query or url.fragment:
        parser.error('Use the exact HTTPS origin of the Site')
    token=os.environ.get('DH_ADMIN_TOKEN') or getpass.getpass('Admin key: ')
    if args.operation=='issue':
        if os.path.exists(args.output):
            parser.error('Choose a new output file')
        payload={'count':args.count}
    else:
        payload={'code':getpass.getpass('Original purchase code: ')}
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*_args,**_kwargs):
            return None
    req=urllib.request.Request(args.origin.rstrip('/')+'/api/admin/'+args.operation,json.dumps(payload).encode(),
        {'Content-Type':'application/json','Authorization':'Bearer '+token})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=20) as res:
        data=json.load(res)
    if args.operation=='issue':
        os.umask(0o077)
        workbook(args.output,data['codes'])
        print(f"Saved {len(data['codes'])} codes to {args.output}")
    elif args.operation=='reissue':
        print(data['code'])
    elif args.operation=='restore':
        print(data['recovery'])
        print(f"First use required within {data['expiresInMinutes']} minutes.")
    else:
        print('Access revoked.')

if __name__=='__main__':
    main()
