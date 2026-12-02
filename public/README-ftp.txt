ONE MORE TAB — how to put this online over FTP
==============================================

Everything in this folder is the finished website. There is no build step,
no database, no PHP, no Node. Upload the files and it runs.

Size: about 19 MB, roughly 2,030 files. Over a normal FTP connection that
is a few minutes; over SFTP it is quicker. Nothing needs to be executed.

WHAT TO UPLOAD
--------------
Upload the CONTENTS of this folder (not the folder itself) into your web
root — usually called public_html, htdocs, www or httpdocs.

  index.html          the loop (one card at a time)
  categories.html     all 98 categories
  browse.html         search and filter all 1,919 finds
  today.html          the daily pick
  shelf.html          what you have collected
  about.html  report.html  404.html
  things.json         1,919 finds
  categories.json     the 98 category records
  sitemap.xml  robots.txt  .htaccess
  f/                  one page per find (1,919 files)
  c/                  one page per category (97 files)
  assets/             css + js, hashed filenames

STEP BY STEP (FileZilla)
------------------------
1. File > Site Manager > New site.
2. Protocol: FTP (or SFTP if your host gives you that — prefer SFTP).
3. Host, username, password and port come from your hosting panel.
4. Connect. On the right, open public_html (or htdocs/www).
5. On the left, open this folder. Select everything inside it.
6. Drag it to the right. Wait for the queue to finish — it will take a
   few minutes for the 2,000-odd small files.
7. Visit your domain. Done.

Cyberduck: Bookmark the server, then drag the files the same way.
Windows Explorer / macOS Finder can also open an ftp:// address directly.

UPLOADING INTO A SUBFOLDER
--------------------------
Works unchanged. Upload into /public_html/site/ and the site lives at
https://yourdomain.com/site/ — all paths are relative.
The only thing to change is the ErrorDocument line in .htaccess.

IF .htaccess CAUSES A 500 ERROR
-------------------------------
Some hosts block directives. Delete .htaccess; the site still works,
you only lose compression, cache headers and the custom 404 page.

UPDATES
-------
Re-upload index.html, assets/, things.json, categories.json, f/ and c/
after a new build. Because the CSS and JS filenames are hashed, browsers
pick up new files automatically; you do not need to clear anything.

WHERE THE CATALOGUE COMES FROM
------------------------------
Names, outbound links and categories were imported from Bored.com's public
category pages (https://www.bored.com/categories/), along with a one-line
summary per find. Those summaries are quoted and attributed on each find
page — they are Bored.com's words, not ours.

Time costs, rarities, category copy, the loop, the shelf and the layout
are original to this site.

Before publishing publicly you should decide about that quoted text:
either keep the attribution (as built), rewrite the one-line summaries in
your own words, or blank the "note" field in things.json — the find pages
fall back to the spec block and still work.

Fifty finds (the ones with full "What it is / How to use it / Why it is
here / Tips / FAQ" sections) are written from scratch.

WHAT IS STORED WHERE
--------------------
Nothing personal is on the server. The shelf, tab counter and streak live
in the visitor's browser localStorage (key omt.v1). There are no cookies,
no analytics and no third-party requests from this site itself — though
the sites you link out to will do whatever they do.

CHANGING THE DOMAIN
-------------------
robots.txt and sitemap.xml point at https://onemoretab.fun. Replace that
domain in both files (and the canonical tags inside f/*.html and c/*.html,
which are generated from the SITE constant in scripts/find-pages.mjs) if
you host somewhere else.

REFRESHING THE CATALOGUE
------------------------
  bun run import   # re-read Bored.com's category pages into data/
  bun run build    # regenerate things.json, the pages and the zip
Then upload the changed files.
