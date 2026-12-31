sed 's#shots/bt_#art/btn/out/gun_#' allguns.sh > /tmp/fg.sh; sed 's#shots/br_#art/btn/out/round_#' allrounds.sh > /tmp/fr.sh; sed 's#shots/bg_#art/btn/out/mag_#' allmags.sh > /tmp/fm.sh
mkdir -p out; bash /tmp/fr.sh 448 64; bash /tmp/fm.sh 320 64; bash /tmp/fg.sh 960 48; echo ALL
