cd /home/user/work/legs/hdr && xargs -P 8 -n 4 curl -s -m 200 --remote-name-all < urls.txt; echo hdr $(ls *.hdr | wc -l) $(du -sh . | cut -f1)
mkdir -p ../oi/masks && cd ../oi/masks && xargs -P 8 -n 2 curl -s -m 200 --remote-name-all < ../mask_urls.txt; echo masks $(ls *.zip | wc -l)
mkdir -p ../real && cd ../real && xargs -P 24 -n 12 curl -s -m 100 --remote-name-all < ../real_urls.txt; echo photos $(ls | wc -l) $(du -sh . | cut -f1)
echo ALL DONE
