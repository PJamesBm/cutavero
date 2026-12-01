import unittest
from backend.ai_models import choose_model, MODELS
from backend.ai_limits import output_dimensions, POLICIES

class ModelSelectionTests(unittest.TestCase):
    def check(self, w,h,target,mode,key):
        ow,oh=output_dimensions(w,h,target,POLICIES['admin'])
        self.assertEqual(choose_model(mode,w,h,ow,oh),MODELS[key])
        if target != 'restore': self.assertEqual(min(ow,oh), int(target))
        return ow,oh

    def test_144_to_720(self):
        self.assertEqual(self.check(256,144,'720','quality','quality4'), (1280,720))
    def test_portrait_144_to_720(self):
        self.assertEqual(self.check(144,256,'720','quality','quality4'), (720,1280))
    def test_360_to_720(self): self.check(640,360,'720','quality','quality2')
    def test_240_to_720(self): self.check(426,240,'720','quality','quality4')
    def test_720_to_4k(self): self.check(1280,720,'2160','quality','quality4')
    def test_same_resolution(self): self.check(1280,720,'restore','quality','quality2')
    def test_fast(self): self.check(256,144,'720','fast','fast')
    def test_plan_cap(self):
        with self.assertRaises(ValueError): output_dimensions(256,144,'2160',POLICIES['plus'])
    def test_bad_mode(self):
        with self.assertRaises(ValueError): choose_model('other',256,144,1280,720)

if __name__=='__main__': unittest.main()
